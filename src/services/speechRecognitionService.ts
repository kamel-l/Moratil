/**
 * غلاف موحّد حول التعرّف على الكلام.
 * - على أندرويد/iOS يستخدم @capacitor-community/speech-recognition.
 * - على الويب (أثناء التطوير) يستخدم Web Speech API إن توفّر في المتصفح.
 */
import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';

/** لغة التعرّف الافتراضية للعربية. */
const RECOGNITION_LANGUAGE = 'ar-SA';

export interface RecitationStartOptions {
  /** يُستدعى مع كل تحديث للنص المُتعرَّف عليه. */
  onText: (text: string, isFinal: boolean) => void;
  /** يُستدعى عند حدوث خطأ في التعرّف. */
  onError?: (message: string) => void;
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
    nativePartialListener = await SpeechRecognition.addListener('partialResults', (data) => {
      const text = data.matches?.[0];
      if (text) options.onText(text, false);
    });
    try {
      const { matches } = await SpeechRecognition.start({
        language: RECOGNITION_LANGUAGE,
        maxResults: 3,
        partialResults: true,
        popup: false,
      });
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
    try {
      const { listening } = await SpeechRecognition.isListening();
      if (listening) await SpeechRecognition.stop();
    } catch {
      // تجاهل: قد لا يكون الاستماع نشطًا.
    }
    if (nativePartialListener) {
      const listener = nativePartialListener;
      nativePartialListener = null;
      try {
        await listener.remove();
      } catch {
        // تجاهل أخطاء إزالة المستمع.
      }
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
