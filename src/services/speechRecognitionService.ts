/**
 * غلاف موحّد حول التعرّف على الكلام.
 * - على أندرويد: يستخدم في الوضع المتّصل plugin أصليًا مخصّصًا (`ContinuousSpeech`)
 *   يُبقي الميكروفون مستمعًا عبر سكتات الوقف، وإلا يعود إلى
 *   @capacitor-community/speech-recognition.
 * - على iOS يستخدم @capacitor-community/speech-recognition.
 * - على الويب (أثناء التطوير) يستخدم Web Speech API إن توفّر في المتصفح.
 */
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

/** لغة التعرّف الافتراضية للعربية. */
const RECOGNITION_LANGUAGE = 'ar-SA';

/**
 * plugin أصلي مخصّص (أندرويد) للتعرّف المتّصل: يُطيل مُهَل السكتة قبل إنهاء المقطع
 * فيبقى الميكروفون مستمعًا عبر سكتات الوقف بين الآيات، ويُعيد التشغيل داخليًا فورًا
 * عند أي توقّف مع تجميع النص تراكميًا.
 */
interface ContinuousSpeechNativePlugin {
  start(options: { language?: string; silenceMs?: number }): Promise<void>;
  stop(): Promise<void>;
  addListener(
    eventName: 'partialResults',
    listenerFunc: (data: { matches: string[] }) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: 'speechError',
    listenerFunc: (data: { message: string }) => void,
  ): Promise<PluginListenerHandle>;
}

const ContinuousSpeech = registerPlugin<ContinuousSpeechNativePlugin>('ContinuousSpeech');

/** هل الـplugin الأصلي متاح؟ تبقى null قبل أول محاولة. */
let continuousSpeechAvailable: boolean | null = null;

export interface RecitationStartOptions {
  /** يُستدعى مع كل تحديث للنص المُتعرَّف عليه. */
  onText: (text: string, isFinal: boolean) => void;
  /** يُستدعى عند حدوث خطأ في التعرّف. */
  onError?: (message: string) => void;
  /**
   * عند true تُدار جلسة استماع متّصلة: يُعاد تشغيل المُعرّف تلقائيًا بعد كل
   * توقّف طبيعي في الكلام ويُجمَع النص عبر المقاطع (مناسب لتسميع مقطع كامل).
   */
  continuous?: boolean;
}

// ── الحد الأدنى من أنواع Web Speech API (غير مُعرّفة في lib.dom لكل المتصفحات) ──
interface WebSpeechAlternative {
  transcript: string;
}
interface WebSpeechResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: WebSpeechAlternative;
}
interface WebSpeechResultList {
  readonly length: number;
  [index: number]: WebSpeechResult;
}
interface WebSpeechEvent {
  results: WebSpeechResultList;
}
interface WebSpeechInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: WebSpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}
interface WebSpeechCtor {
  new (): WebSpeechInstance;
}

function getWebSpeechCtor(): WebSpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const globalWindow = window as unknown as {
    SpeechRecognition?: WebSpeechCtor;
    webkitSpeechRecognition?: WebSpeechCtor;
  };
  return globalWindow.SpeechRecognition ?? globalWindow.webkitSpeechRecognition ?? null;
}

let nativePartialListener: PluginListenerHandle | null = null;
let webRecognition: WebSpeechInstance | null = null;

// ── حالة جلسة التعرّف المتّصل عبر الـplugin الأصلي المخصّص ──
let continuousNativeActive = false;
let continuousNativeListeners: PluginListenerHandle[] = [];

// ── حالة جلسة التسميع المتّصل (تجميع النص عبر مقاطع الاستماع المتعددة) ──
interface ContinuousSession {
  options: RecitationStartOptions;
  /** النص المثبَّت من المقاطع المنتهية. */
  committed: string;
  /** نص المقطع الجاري حاليًا. */
  sessionText: string;
  stopping: boolean;
  restarting: boolean;
  restartTimer: ReturnType<typeof setTimeout> | null;
  watchdog: ReturnType<typeof setInterval> | null;
  lastStartAt: number;
  partialListener: PluginListenerHandle | null;
  stateListener: PluginListenerHandle | null;
}

let continuousSession: ContinuousSession | null = null;

/** زمن مهلة قصير بعد توقّف الكلام قبل إعادة تشغيل المُعرّف، لالتقاط النتيجة النهائية. */
const CONTINUOUS_RESTART_DELAY_MS = 350;
/** دورة المراقب الاحتياطي للتأكد من أن المُعرّف ما زال يعمل. */
const CONTINUOUS_WATCHDOG_MS = 1500;

function combineTranscripts(first: string, second: string): string {
  return `${first} ${second}`.replace(/\s+/g, ' ').trim();
}

function emitContinuousText(session: ContinuousSession): void {
  session.options.onText(combineTranscripts(session.committed, session.sessionText), false);
}

async function beginNativeListening(): Promise<void> {
  await SpeechRecognition.start({
    language: RECOGNITION_LANGUAGE,
    maxResults: 3,
    partialResults: true,
    popup: false,
  });
}

async function beginContinuousListening(session: ContinuousSession): Promise<void> {
  session.restarting = true;
  try {
    await beginNativeListening();
    session.lastStartAt = Date.now();
  } finally {
    session.restarting = false;
  }
}

/** يثبّت نص المقطع المنتهي ثم يبدأ مقطعًا جديدًا لإكمال التسميع المتّصل. */
function restartContinuousSession(session: ContinuousSession): void {
  if (session.stopping || session.restarting || continuousSession !== session) return;
  session.lastStartAt = Date.now();
  if (session.sessionText.trim()) {
    session.committed = combineTranscripts(session.committed, session.sessionText);
    session.sessionText = '';
    emitContinuousText(session);
  }
  beginContinuousListening(session).catch(() => {
    if (!session.stopping) session.options.onError?.('speech-restart-failed');
  });
}

async function removeHandles(handles: (PluginListenerHandle | null)[]): Promise<void> {
  for (const handle of handles) {
    if (handle) {
      try {
        await handle.remove();
      } catch {
        // تجاهل أخطاء إزالة المستمع.
      }
    }
  }
}

function clearContinuousTimers(session: ContinuousSession): void {
  if (session.restartTimer) {
    clearTimeout(session.restartTimer);
    session.restartTimer = null;
  }
  if (session.watchdog) {
    clearInterval(session.watchdog);
    session.watchdog = null;
  }
}

/** مهلة السكتة قبل إنهاء المقطع عبر الـplugin الأصلي (٥ ثوانٍ) — تكفي لسكتات الوقف. */
const CONTINUOUS_SILENCE_MS = 5000;

/**
 * يبدأ التعرّف المتّصل عبر الـplugin الأصلي. يعيد false إن لم يكن متاحًا (كأن يكون
 * التطبيق على iOS أو لم يُسجَّل الـplugin) ليُرجع المتصل إلى المسار الاحتياطي.
 */
async function startNativeSpeechContinuous(options: RecitationStartOptions): Promise<boolean> {
  if (continuousSpeechAvailable === false) return false;

  const listeners: PluginListenerHandle[] = [];
  try {
    listeners.push(
      await ContinuousSpeech.addListener('partialResults', (data) => {
        const text = data.matches?.[0];
        if (text) options.onText(text, false);
      }),
    );
    listeners.push(
      await ContinuousSpeech.addListener('speechError', (data) => {
        options.onError?.(data.message);
      }),
    );
    await ContinuousSpeech.start({
      language: RECOGNITION_LANGUAGE,
      silenceMs: CONTINUOUS_SILENCE_MS,
    });
  } catch {
    await removeHandles(listeners);
    continuousSpeechAvailable = false;
    return false;
  }

  continuousSpeechAvailable = true;
  continuousNativeListeners = listeners;
  continuousNativeActive = true;
  return true;
}

async function stopNativeSpeechContinuous(): Promise<void> {
  if (!continuousNativeActive) return;
  continuousNativeActive = false;
  try {
    await ContinuousSpeech.stop();
  } catch {
    // تجاهل: قد تكون الجلسة منتهية بالفعل.
  }
  const listeners = continuousNativeListeners;
  continuousNativeListeners = [];
  await removeHandles(listeners);
}

async function startNativeContinuous(options: RecitationStartOptions): Promise<void> {
  const session: ContinuousSession = {
    options,
    committed: '',
    sessionText: '',
    stopping: false,
    restarting: false,
    restartTimer: null,
    watchdog: null,
    lastStartAt: 0,
    partialListener: null,
    stateListener: null,
  };
  continuousSession = session;

  session.partialListener = await SpeechRecognition.addListener('partialResults', (data) => {
    if (session.stopping) return;
    session.sessionText = data.matches?.[0] ?? '';
    emitContinuousText(session);
  });

  // على أندرويد: يتوقف المُعرّف تلقائيًا بعد كل مقطع صوتي، فنُعيد تشغيله لإكمال التسميع.
  session.stateListener = await SpeechRecognition.addListener('listeningState', (data) => {
    if (session.stopping) return;
    if (data?.status === 'stopped') {
      // نُبقي المراقب بعيدًا خلال مهلة إعادة التشغيل القصيرة.
      session.lastStartAt = Date.now();
      if (session.restartTimer) clearTimeout(session.restartTimer);
      session.restartTimer = setTimeout(() => {
        session.restartTimer = null;
        restartContinuousSession(session);
      }, CONTINUOUS_RESTART_DELAY_MS);
    }
  });

  try {
    await beginContinuousListening(session);
  } catch (error) {
    await removeHandles([session.partialListener, session.stateListener]);
    session.partialListener = null;
    session.stateListener = null;
    if (continuousSession === session) continuousSession = null;
    throw error instanceof Error ? error : new Error('speech-start-failed');
  }

  // مراقب احتياطي: إن توقّف المُعرّف دون إطلاق حدث التوقّف، نُعيد تشغيله.
  session.watchdog = setInterval(() => {
    if (session.stopping || session.restarting || continuousSession !== session) return;
    if (Date.now() - session.lastStartAt < CONTINUOUS_WATCHDOG_MS) return;
    void SpeechRecognition.isListening()
      .then(({ listening }) => {
        if (!listening && !session.stopping && continuousSession === session) {
          restartContinuousSession(session);
        }
      })
      .catch(() => {
        // تجاهل: قد يفشل الفحص المؤقت.
      });
  }, CONTINUOUS_WATCHDOG_MS);
}

/** هل التطبيق يعمل كتطبيق أصلي (Capacitor)؟ */
export function isNativeSpeechPlatform(): boolean {
  return Capacitor.isNativePlatform();
}

/** يتحقق من إتاحة التعرّف على الكلام على الجهاز الحالي. */
export async function checkRecitationAvailability(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    try {
      const { available } = await SpeechRecognition.available();
      return available;
    } catch {
      return false;
    }
  }
  return getWebSpeechCtor() !== null;
}

/** يضمن الحصول على إذن الميكروفون (يعيد true إن كان ممنوحًا). */
export async function ensureRecitationPermission(): Promise<boolean> {
  // على الويب يطلب المتصفح الإذن تلقائيًا عند بدء الاستماع.
  if (!Capacitor.isNativePlatform()) return true;
  try {
    const status = await SpeechRecognition.checkPermissions();
    if (status.speechRecognition === 'granted') return true;
    const requested = await SpeechRecognition.requestPermissions();
    return requested.speechRecognition === 'granted';
  } catch {
    return false;
  }
}

/** يبدأ الاستماع ويستدعي onText مع كل تحديث. يُوقف أي جلسة سابقة أولًا. */
export async function startRecitation(options: RecitationStartOptions): Promise<void> {
  await stopRecitation();

  if (Capacitor.isNativePlatform()) {
    if (options.continuous) {
      // الـplugin الأصلي يُبقي الميكروفون متّصلًا عبر سكتات الوقف؛ وإن لم يتوفّر
      // (مثل iOS) نعود إلى المسار الاحتياطي القائم على إعادة تشغيل المُعرّف.
      const started = await startNativeSpeechContinuous(options);
      if (!started) await startNativeContinuous(options);
      return;
    }

    nativePartialListener = await SpeechRecognition.addListener('partialResults', (data) => {
      const text = data.matches?.[0];
      if (text) options.onText(text, false);
    });
    try {
      // ملاحظة: عند طلب النتائج الجزئية (partialResults) يحلّ الـplugin النداء دون أي حمولة،
      // لذا قد تكون القيمة المعادة undefined — لا نستخدم التفكيك المباشر لتفادي استثناء TypeError.
      const result = await SpeechRecognition.start({
        language: RECOGNITION_LANGUAGE,
        maxResults: 3,
        partialResults: true,
        popup: false,
      });
      const matches = result?.matches;
      if (matches?.[0]) options.onText(matches[0], true);
    } catch (error) {
      await stopRecitation();
      throw error instanceof Error ? error : new Error('speech-start-failed');
    }
    return;
  }

  const Ctor = getWebSpeechCtor();
  if (!Ctor) throw new Error('speech-not-supported');

  const recognition = new Ctor();
  webRecognition = recognition;
  recognition.lang = RECOGNITION_LANGUAGE;
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    let transcript = '';
    for (let index = 0; index < event.results.length; index += 1) {
      transcript += `${event.results[index][0].transcript} `;
    }
    const lastResult = event.results[event.results.length - 1];
    options.onText(transcript.trim(), Boolean(lastResult?.isFinal));
  };
  recognition.onerror = (event) => {
    options.onError?.(event.error);
  };

  try {
    recognition.start();
  } catch (error) {
    webRecognition = null;
    throw error instanceof Error ? error : new Error('speech-start-failed');
  }
}

/** يوقف الاستماع ويحرّر الموارد. */
export async function stopRecitation(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    // إنهاء جلسة الـplugin الأصلي المتّصل إن كانت نشطة.
    await stopNativeSpeechContinuous();

    // إنهاء جلسة التسميع المتّصل الاحتياطية ومنع أي إعادة تشغيل مجدولة.
    if (continuousSession) {
      const session = continuousSession;
      continuousSession = null;
      session.stopping = true;
      clearContinuousTimers(session);
      const handles = [session.partialListener, session.stateListener];
      session.partialListener = null;
      session.stateListener = null;
      await removeHandles(handles);
    }

    try {
      const { listening } = await SpeechRecognition.isListening();
      if (listening) await SpeechRecognition.stop();
    } catch {
      // تجاهل: قد لا يكون الاستماع نشطًا.
    }
    if (nativePartialListener) {
      const listener = nativePartialListener;
      nativePartialListener = null;
      await removeHandles([listener]);
    }
    return;
  }

  if (webRecognition) {
    const recognition = webRecognition;
    webRecognition = null;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.stop();
    } catch {
      // تجاهل: قد يكون التعرّف متوقفًا بالفعل.
    }
  }
}
