import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import { Ayah, Riwaya } from '../types/quran';
import {
  evaluateRecitation,
  toArabicDigits,
  type RecitationEvaluation,
  type RecitationWordStatus,
} from '../utils/arabicUtils';
import {
  addPointsAndVerses,
  recordRecitationSession,
  recordVerseResult,
} from '../services/storageService';
import {
  checkRecitationAvailability,
  ensureRecitationPermission,
  startRecitation,
  stopRecitation,
} from '../services/speechRecognitionService';
import { Button } from './ui';

interface RecitationEvaluatorProps {
  /** مقطع الآيات المطلوب تسميعه آيةً آية. */
  ayahs: Ayah[];
  surahNumber: number;
  surahName: string;
  riwaya: Riwaya;
  /** يُستدعى بعد تسجيل نتيجة كل آية لتحديث الإحصاءات في الواجهة. */
  onRecorded?: () => void;
}

type Phase = 'idle' | 'listening' | 'review' | 'done';
type Availability = 'checking' | 'available' | 'unavailable';

const WORD_CLASS: Record<RecitationWordStatus, string> = {
  correct: 'text-emerald-700',
  close: 'text-amber-600 underline decoration-amber-300 decoration-dotted underline-offset-4',
  wrong: 'text-rose-700 underline decoration-rose-400 decoration-wavy underline-offset-4',
  missing: 'text-stone-400 line-through decoration-2',
};

const EMPTY_SUMMARY = { attempted: 0, flawless: 0, accuracySum: 0 };

function accuracyTone(accuracy: number): string {
  if (accuracy >= 90) return 'border-emerald-200 bg-emerald-50 text-emerald-800';
  if (accuracy >= 70) return 'border-amber-200 bg-amber-50 text-amber-800';
  return 'border-rose-200 bg-rose-50 text-rose-800';
}

export const RecitationEvaluator: React.FC<RecitationEvaluatorProps> = ({
  ayahs,
  surahNumber,
  surahName,
  riwaya,
  onRecorded,
}) => {
  const [availability, setAvailability] = useState<Availability>('checking');
  const [phase, setPhase] = useState<Phase>('idle');
  const [index, setIndex] = useState(0);
  const [transcript, setTranscript] = useState('');
  const [evaluation, setEvaluation] = useState<RecitationEvaluation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);

  const transcriptRef = useRef('');
  const startedAtRef = useRef(0);
  const recordedRef = useRef(false);

  const currentAyah = ayahs[index] ?? null;
  const selectionKey = useMemo(
    () => `${surahNumber}:${ayahs[0]?.numberInSurah ?? 0}-${ayahs.length}`,
    [surahNumber, ayahs],
  );

  // فحص توفّر خدمة التعرّف على الكلام
  useEffect(() => {
    let isMounted = true;
    checkRecitationAvailability()
      .then((available) => {
        if (isMounted) setAvailability(available ? 'available' : 'unavailable');
      })
      .catch(() => {
        if (isMounted) setAvailability('unavailable');
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // تحرير الميكروفون عند إغلاق المكوّن
  useEffect(
    () => () => {
      void stopRecitation();
    },
    [],
  );

  // إعادة التهيئة عند تغيير السورة أو المقطع
  useEffect(() => {
    setIndex(0);
    setSummary(EMPTY_SUMMARY);
    setPhase('idle');
    setEvaluation(null);
    setTranscript('');
    setError(null);
    transcriptRef.current = '';
    void stopRecitation();
  }, [selectionKey]);

  const handleStart = useCallback(async () => {
    if (!currentAyah) return;
    setError(null);
    setEvaluation(null);
    setTranscript('');
    transcriptRef.current = '';

    const granted = await ensureRecitationPermission();
    if (!granted) {
      setError('لم يُمنح إذن الميكروفون. فعّل الإذن من إعدادات الجهاز ثم أعد المحاولة.');
      return;
    }

    try {
      await startRecitation({
        onText: (text) => {
          transcriptRef.current = text;
          setTranscript(text);
        },
        onError: () => setError('تعذّر التعرّف على الصوت. حاول مرة أخرى.'),
      });
      startedAtRef.current = Date.now();
      recordedRef.current = false;
      setPhase('listening');
    } catch {
      setError('تعذّر تشغيل الميكروفون. تأكّد من دعم الجهاز لخدمة التعرّف على الكلام.');
      setPhase('idle');
    }
  }, [currentAyah]);

  const handleStop = useCallback(async () => {
    await stopRecitation();
    const ayah = ayahs[index];
    if (!ayah) return;

    const result = evaluateRecitation(transcriptRef.current, ayah.text);
    setEvaluation(result);
    setPhase('review');

    if (!recordedRef.current) {
      recordedRef.current = true;
      const elapsed = Math.max(0, Math.round((Date.now() - startedAtRef.current) / 1000));
      recordVerseResult(surahNumber, ayah.numberInSurah, result.isFlawless, result.mistakes, riwaya);
      addPointsAndVerses(result.isFlawless ? 10 : 4, 1, elapsed, result.accuracy);
      recordRecitationSession();
      setSummary((previous) => ({
        attempted: previous.attempted + 1,
        flawless: previous.flawless + (result.isFlawless ? 1 : 0),
        accuracySum: previous.accuracySum + result.accuracy,
      }));
      onRecorded?.();
    }
  }, [ayahs, index, riwaya, onRecorded, surahNumber]);

  const resetAyahState = useCallback(() => {
    setEvaluation(null);
    setTranscript('');
    transcriptRef.current = '';
    setError(null);
    setPhase('idle');
  }, []);

  const handleNext = useCallback(async () => {
    await stopRecitation();
    resetAyahState();
    if (index + 1 < ayahs.length) setIndex(index + 1);
    else setPhase('done');
  }, [ayahs.length, index, resetAyahState]);

  const handleSkip = useCallback(async () => {
    await stopRecitation();
    resetAyahState();
    if (index + 1 < ayahs.length) setIndex(index + 1);
    else setPhase('done');
  }, [ayahs.length, index, resetAyahState]);

  const handleRestartAll = useCallback(() => {
    setSummary(EMPTY_SUMMARY);
    setIndex(0);
    resetAyahState();
  }, [resetAyahState]);

  if (ayahs.length === 0) {
    return (
      <p className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
        اختر مقطعًا من السورة لتسميعه صوتيًا.
      </p>
    );
  }

  const canStart = availability === 'available';
  const overallAccuracy =
    summary.attempted > 0 ? Math.round(summary.accuracySum / summary.attempted) : 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-stone-500">
          سورة {surahName} · الآية {toArabicDigits(index + 1)} من {toArabicDigits(ayahs.length)}
          {currentAyah && ` · رقم الآية ${toArabicDigits(currentAyah.numberInSurah)}`}
        </span>
        {summary.attempted > 0 && (
          <span className="text-xs text-stone-500">
            متوسط الدقة {toArabicDigits(overallAccuracy)}٪ · آيات متقنة {toArabicDigits(summary.flawless)}
          </span>
        )}
      </div>

      {availability === 'unavailable' && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">
          التسميع الآلي غير متاح على هذا الجهاز. ثبّت تطبيق الجوال وتأكّد من دعم خدمة التعرّف على
          الكلام بالعربية.
        </p>
      )}

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-6 text-rose-800" role="alert">
          {error}
        </p>
      )}

      {phase === 'done' ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-700" />
          <div>
            <h3 className="font-bold text-emerald-950">أتممت تسميع المقطع</h3>
            <p className="mt-1 text-sm text-emerald-900/80">
              تسميع {toArabicDigits(summary.attempted)} آية · متوسط الدقة{' '}
              {toArabicDigits(overallAccuracy)}٪ · آيات متقنة {toArabicDigits(summary.flawless)}
            </p>
          </div>
          <Button variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={handleRestartAll}>
            إعادة من البداية
          </Button>
        </div>
      ) : (
        currentAyah && (
          <>
            <div className="rounded-2xl border border-[#a08750] bg-[#fdfaf0] p-4 sm:p-5">
              {evaluation ? (
                <p dir="rtl" className="font-quran text-2xl leading-[2.4] text-stone-900">
                  {evaluation.words.map((word, wordIndex) => (
                    <span key={wordIndex} className={WORD_CLASS[word.status]}>
                      {word.expectedWord}{' '}
                    </span>
                  ))}
                </p>
              ) : (
                <p dir="rtl" className="font-quran text-2xl leading-[2.4] text-stone-900">
                  {currentAyah.text}
                </p>
              )}

              {evaluation && (
                <>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#e6d6ad] pt-3 text-[11px] text-stone-500">
                    <span className="text-emerald-700">مطابق</span>
                    <span className="text-amber-600">قريب</span>
                    <span className="text-rose-700">خطأ</span>
                    <span className="text-stone-400">ناقص</span>
                  </div>
                  {evaluation.extras.length > 0 && (
                    <p className="mt-2 text-xs text-stone-500">
                      كلمات إضافية: {evaluation.extras.join('، ')}
                    </p>
                  )}
                </>
              )}
            </div>

            {phase === 'listening' && (
              <div className="min-h-14 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3" aria-live="polite">
                {transcript ? (
                  <p dir="rtl" className="font-quran text-lg leading-8 text-stone-800">
                    {transcript}
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-emerald-900/70">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    جارٍ الاستماع… اقرأ الآية بصوت واضح.
                  </p>
                )}
              </div>
            )}

            {phase === 'review' && evaluation && (
              <div className="space-y-3">
                <div className={`rounded-2xl border p-4 ${accuracyTone(evaluation.accuracy)}`}>
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold opacity-80">دقة التسميع</p>
                      <p className="text-3xl font-bold">{toArabicDigits(evaluation.accuracy)}٪</p>
                    </div>
                    <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-bold">
                      {evaluation.isFlawless ? 'تسميع متقن' : 'يحتاج مراجعة'}
                    </span>
                  </div>
                </div>

                {evaluation.mistakes.length > 0 && (
                  <ul className="space-y-1.5 rounded-xl border border-rose-100 bg-rose-50/60 p-3 text-xs text-rose-900">
                    {evaluation.mistakes.map((mistake, mistakeIndex) => (
                      <li key={mistakeIndex} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />
                        <span>
                          توقّعنا «{mistake.expectedWord}»
                          {mistake.recitedWord
                            ? ` لكن سُمع «${mistake.recitedWord}»`
                            : ' ولم تُسمع'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {phase === 'idle' && (
                <>
                  <Button
                    icon={<Mic className="h-4 w-4" />}
                    onClick={handleStart}
                    disabled={!canStart}
                  >
                    ابدأ التسميع
                  </Button>
                  <Button
                    variant="ghost"
                    icon={<SkipForward className="h-4 w-4" />}
                    onClick={handleSkip}
                  >
                    تخطّي الآية
                  </Button>
                </>
              )}

              {phase === 'listening' && (
                <Button variant="danger" icon={<MicOff className="h-4 w-4" />} onClick={handleStop}>
                  <span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
                  أوقف وقايِم
                </Button>
              )}

              {phase === 'review' && (
                <>
                  <Button
                    variant="secondary"
                    icon={<RotateCcw className="h-4 w-4" />}
                    onClick={handleStart}
                  >
                    أعد المحاولة
                  </Button>
                  <Button
                    icon={
                      index + 1 < ayahs.length ? (
                        <ArrowLeft className="h-4 w-4" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4" />
                      )
                    }
                    onClick={handleNext}
                  >
                    {index + 1 < ayahs.length ? 'الآية التالية' : 'إنهاء التسميع'}
                  </Button>
                </>
              )}
            </div>
          </>
        )
      )}
    </div>
  );
};
