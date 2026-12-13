import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Headphones,
  LayoutList,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { Ayah, Reciter, Riwaya, Surah } from '../types/quran';
import { getAyahPageNumber, getSurahWithAyahs } from '../data/quranData';
import { SurahMeta } from '../data/quranSurahsList';
import { getAyahAudioUrl, getRecitersByRiwaya, POPULAR_RECITERS } from '../utils/audioReciters';
import {
  countCoveredAyahs,
  evaluateRecitation,
  extractWords,
  removeOpeningBasmalah,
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
import { cn } from '../utils/cn';
import { FitPageToHeight } from './ui/FitPageToHeight';
import { RecitationEvaluator } from './RecitationEvaluator';

// ═══════════════════════════════════════════════════════════════
// الأنواع والمساعدات
// ═══════════════════════════════════════════════════════════════
type UnitSize = number | 'page';
type DisplayMode = 'cards' | 'mushaf';

interface MemorizationModeProps {
  allSurahs: readonly SurahMeta[];
  selectedReciter: Reciter;
  onSelectReciter: (reciter: Reciter) => void;
  riwaya: Riwaya; // ✅ الرواية الحالية لتحميل النص الصحيح
  /** السورة التي يفتحها التطبيق عند الدخول إلى وضع الحفظ (من آخر موضع). */
  initialSurahNumber?: number;
  /** الآية التي يبدأ منها النطاق عند الدخول إلى وضع الحفظ (من آخر موضع). */
  initialAyahNumber?: number;
  /** يُستدعى بعد تسجيل نتيجة تسميع جديدة لتحديث الإحصاءات وخطط المراجعة. */
  onProgressRecorded?: () => void;
}

interface PlaybackSession {
  ayahNumbers: number[];
  repetitions: number;
  ayahIndex: number;
  repetition: number;
  scope: 'unit' | 'passage';
}

function pageOf(ayah: Ayah): number {
  const p =
    (ayah as { page?: number; pageNumber?: number }).page ??
    (ayah as { pageNumber?: number }).pageNumber;
  return typeof p === 'number' && p > 0 ? p : 1;
}

function arabicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function groupByPage(ayahs: Ayah[]): Map<number, Ayah[]> {
  const map = new Map<number, Ayah[]>();
  for (const ayah of ayahs) {
    const page = pageOf(ayah);
    if (!map.has(page)) map.set(page, []);
    map.get(page)!.push(ayah);
  }
  return map;
}

function splitIntoUnits(ayahs: Ayah[], unitSize: number): Ayah[][] {
  const units: Ayah[][] = [];
  for (let index = 0; index < ayahs.length; index += unitSize) {
    units.push(ayahs.slice(index, index + unitSize));
  }
  return units;
}

/** ألوان كلمات التسميع حسب حالتها في تقييم المقطع الكامل. */
const PASSAGE_WORD_CLASS: Record<RecitationWordStatus, string> = {
  correct: 'text-emerald-700',
  close: 'text-amber-600 underline decoration-amber-300 decoration-dotted underline-offset-4',
  wrong: 'text-rose-700 underline decoration-rose-400 decoration-wavy underline-offset-4',
  missing: 'text-stone-400 line-through decoration-2',
};

function passageAccuracyTone(accuracy: number): string {
  if (accuracy >= 90) return 'border-emerald-300 bg-emerald-100 text-emerald-900';
  if (accuracy >= 70) return 'border-amber-300 bg-amber-100 text-amber-900';
  return 'border-rose-300 bg-rose-100 text-rose-900';
}

/** عتبة الدقة التي يُعدّ عندها التسميع متقنًا في «التكرار الذكي». */
const SMART_REPEAT_TARGET = 90;
/** الحد الأعلى لمحاولات التسميع في «التكرار الذكي» حتى لا تطول الجلسة بلا نهاية. */
const SMART_REPEAT_MAX_ATTEMPTS = 5;

/** خطوات تبويب وضع الحفظ: تحديد المقطع ← الاستماع والترديد ← التسميع والتقييم. */
type MemorizationStep = 1 | 2 | 3;

const MEMORIZATION_STEPS: { id: MemorizationStep; title: string; hint: string }[] = [
  { id: 1, title: 'تحديد المقطع', hint: 'السورة والنطاق والقارئ' },
  { id: 2, title: 'الاستماع والترديد', hint: 'استمع للوحدات وردّد معها' },
  { id: 3, title: 'التسميع والتقييم', hint: 'سمّع بصوتك وقايّم حفظك' },
];

// ═══════════════════════════════════════════════════════════════
// صفحة مصحف كاملة
// ═══════════════════════════════════════════════════════════════
interface MushafPageProps {
  ayahs: Ayah[];
  pageNumber: number;
  surahNumber: number;
  surahName: string;
  isFullRecitation: boolean;
  revealedAyahs: Set<number>;
  onToggleAyah: (ayahNumber: number) => void;
}

const MushafPage: React.FC<MushafPageProps> = ({
  ayahs,
  pageNumber,
  surahNumber,
  surahName,
  isFullRecitation,
  revealedAyahs,
  onToggleAyah,
}) => {
  const startsSurah = ayahs.some((a) => a.numberInSurah === 1);
  const showBasmalah = startsSurah && surahNumber !== 1 && surahNumber !== 9;

  const isMasked = (ayah: Ayah): boolean =>
    isFullRecitation && !revealedAyahs.has(ayah.numberInSurah);

  return (
    <div className="relative mx-auto max-w-3xl">
      <div className="mb-2 flex items-center justify-center gap-2 text-[11px] font-medium text-stone-500">
        <span>صفحة {arabicDigits(pageNumber)}</span>
        <span className="text-stone-300">·</span>
        <span>سورة {surahName}</span>
      </div>

      <div className="rounded-sm bg-[#8b6f3a] p-[3px] shadow-lg">
        <div className="rounded-sm bg-[#f5e6c8] p-[3px]">
          <div className="rounded-sm border border-[#a08750] bg-[#fdfaf0] px-4 py-5 sm:px-7 sm:py-6">
            {startsSurah && (
              <div className="mb-3 flex items-center justify-center">
                <div className="inline-flex items-center gap-2 rounded-sm bg-[#8b6f3a] px-4 py-1 text-[#fdfaf0] shadow-sm">
                  <span className="text-sm">۞</span>
                  <span className="font-serif text-sm font-bold sm:text-base">
                    سورة {surahName}
                  </span>
                  <span className="text-sm">۞</span>
                </div>
              </div>
            )}

            {showBasmalah && (
              <div className="mb-3 text-center font-quran text-lg text-[#5a4a25] sm:text-xl">
                بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
              </div>
            )}

            <div
              dir="rtl"
              className="font-quran text-stone-900"
              style={{
                fontSize: 'var(--mushaf-font, 1.3rem)',
                lineHeight: 2.35,
                textAlign: 'justify',
                textAlignLast: 'center',
              }}
            >
              {ayahs.map((ayah) => {
                const masked = isMasked(ayah);
                return (
                  <React.Fragment key={ayah.numberInSurah}>
                    <span
                      className={
                        masked
                          ? 'select-none opacity-70 blur-sm transition-all duration-200'
                          : 'transition-all duration-200'
                      }
                    >
                      {ayah.text}
                    </span>{' '}
                    <button
                      type="button"
                      onClick={() => onToggleAyah(ayah.numberInSurah)}
                      title={masked ? 'اكشف الآية' : 'أخفِ الآية'}
                      aria-label={`الآية ${ayah.numberInSurah} — ${masked ? 'اكشف' : 'أخفِ'}`}
                      className="mx-0.5 inline-flex items-center justify-center rounded-full align-middle transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full border-2 text-[10px] font-bold text-[#6b5025] ${
                          masked ? 'border-[#a08750] bg-[#fbe5b8]' : 'border-[#a08750] bg-[#fdfaf0]'
                        }`}
                        style={{ boxShadow: 'inset 0 0 0 1px #a08750' }}
                      >
                        {arabicDigits(ayah.numberInSurah)}
                      </span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            <div className="mt-5 flex items-center justify-center gap-1.5 font-serif text-sm text-[#8b6f3a]">
              <span className="text-base">﴿</span>
              <span className="font-bold">{arabicDigits(pageNumber)}</span>
              <span className="text-base">﴾</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// مقطع مصحف متصل
// ═══════════════════════════════════════════════════════════════
interface MushafPassageProps {
  ayahs: Ayah[];
  startAyah: number;
  isFullRecitation: boolean;
  hiddenAyahCount: number;
  revealedAyahs: Set<number>;
  onToggleAyah: (ayahNumber: number) => void;
  compact?: boolean;
}

const MushafPassage: React.FC<MushafPassageProps> = ({
  ayahs,
  startAyah,
  isFullRecitation,
  hiddenAyahCount,
  revealedAyahs,
  onToggleAyah,
  compact = false,
}) => {
  const shouldMask = (ayah: Ayah): boolean => {
    if (isFullRecitation) return !revealedAyahs.has(ayah.numberInSurah);
    const passageIndex = ayah.numberInSurah - startAyah;
    return passageIndex < hiddenAyahCount && !revealedAyahs.has(ayah.numberInSurah);
  };

  const hasMasked = ayahs.some((a) => shouldMask(a));

  return (
    // إطار صفحة مصحف ورقية: حاشية ذهبية معدنية، ثم إطار داخلي مزدوج، وأرضية ورقية كريمية.
    <div className="relative rounded-3xl bg-gradient-to-br from-amber-300 via-amber-100 to-amber-500/80 p-[3px] shadow-[0_18px_40px_-24px_rgba(80,55,10,0.6)]">
      <div
        className={`relative rounded-[1.15rem] border-[3px] border-double border-amber-700/50 bg-[#fdf8e7] shadow-[inset_0_0_26px_-10px_rgba(170,130,55,0.45)] ${
          compact ? 'px-3 py-3' : 'px-4 py-5 sm:px-6 sm:py-6'
        }`}
      >
        {/* زخارف أركان الصفحة */}
        {[
          'top-[2px] right-[7px]',
          'top-[2px] left-[7px]',
          'bottom-[2px] right-[7px]',
          'bottom-[2px] left-[7px]',
        ].map((position) => (
          <span
            key={position}
            aria-hidden="true"
            className={`pointer-events-none absolute ${position} select-none text-xs text-amber-700/50`}
          >
            ۞
          </span>
        ))}

        {/* نصّ الآيات متّصلًا كما في صفحة المصحف: مضبوط الطرفين وآخر سطر مُوسَّط */}
        <div
          dir="rtl"
          className={`font-quran text-stone-900 [text-align:justify] [text-align-last:center] ${
            compact
              ? 'text-xl leading-[2.4] sm:text-2xl'
              : 'text-2xl leading-[2.5] sm:text-[1.75rem]'
          }`}
        >
          {ayahs.map((ayah) => {
            const masked = shouldMask(ayah);
            return (
              <React.Fragment key={ayah.numberInSurah}>
                <span className={masked ? 'select-none opacity-80 blur-sm' : ''}>{ayah.text}</span>
                <button
                  type="button"
                  onClick={() => onToggleAyah(ayah.numberInSurah)}
                  title={masked ? 'اكشف الآية' : 'أخفِ الآية'}
                  aria-label={`الآية ${ayah.numberInSurah} — ${masked ? 'اكشف' : 'أخفِ'}`}
                  className={`mx-[0.35em] inline-flex h-[2.4em] min-w-[2.4em] items-center justify-center rounded-full border text-[0.55em] font-bold align-middle transition-transform hover:scale-110 ${
                    masked
                      ? 'border-amber-600/70 bg-[radial-gradient(circle_at_50%_35%,#f8e7b4,#efd99b)] text-amber-900'
                      : 'border-emerald-500/60 bg-[radial-gradient(circle_at_50%_35%,#dcf5e4,#c8ebd6)] text-emerald-900'
                  }`}
                >
                  {arabicDigits(ayah.numberInSurah)}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        {hasMasked && (
          <p className="mt-2 text-center text-[10px] text-amber-800/70">
            اضغط على رقم الآية لكشفها أو إخفائها
          </p>
        )}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// المكوّن الرئيسي
// ═══════════════════════════════════════════════════════════════
export const MemorizationMode: React.FC<MemorizationModeProps> = ({
  allSurahs,
  selectedReciter,
  onSelectReciter,
  riwaya,
  initialSurahNumber,
  initialAyahNumber,
  onProgressRecorded,
}) => {
  const [surahNumber, setSurahNumber] = useState(initialSurahNumber ?? 1);
  const [surah, setSurah] = useState<Surah | null>(null);
  const [startAyah, setStartAyah] = useState(1);
  const [endAyah, setEndAyah] = useState(7);
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(1);
  const [unitSize, setUnitSize] = useState<UnitSize>('page');
  const [repeatCount, setRepeatCount] = useState(3);
  const [hiddenAyahCount, setHiddenAyahCount] = useState(0);
  const [isFullRecitation, setIsFullRecitation] = useState(false);
  const [revealedAyahs, setRevealedAyahs] = useState<Set<number>>(() => new Set());
  const [displayMode, setDisplayMode] = useState<DisplayMode>('mushaf');
  const [isPageImmersive, setIsPageImmersive] = useState(false);
  /** الخطوة النشطة في تبويب وضع الحفظ (١ تحديد المقطع، ٢ الاستماع، ٣ التسميع). */
  const [activeStep, setActiveStep] = useState<MemorizationStep>(1);
  const immersiveMeasureRef = useRef<HTMLElement | null>(null);
  const [playbackSession, setPlaybackSession] = useState<PlaybackSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pageMetadataError, setPageMetadataError] = useState<string | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  // ── تسميع المقطع كاملًا: جلسة ميكروفون واحدة ثم تقييم النص كله ──
  const [passageAvailability, setPassageAvailability] = useState<
    'checking' | 'available' | 'unavailable'
  >('checking');
  const [isRecordingPassage, setIsRecordingPassage] = useState(false);
  const [passageTranscript, setPassageTranscript] = useState('');
  const [passageEvaluation, setPassageEvaluation] = useState<RecitationEvaluation | null>(null);
  const [passageError, setPassageError] = useState<string | null>(null);
  // ── التكرار الذكي حتى الإتقان: حلقة تسميع تتوقف تلقائيًا عند بلوغ الدقة ──
  const [isSmartRepeat, setIsSmartRepeat] = useState(false);
  const [passageAttempt, setPassageAttempt] = useState(0);
  const [smartRepeatStatus, setSmartRepeatStatus] = useState<
    'idle' | 'countdown' | 'mastered' | 'exhausted'
  >('idle');
  const passageTranscriptRef = useRef('');
  const passageStartedAtRef = useRef(0);
  const passageRecordedRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  // تُطبَّق الآية الابتدائية مرة واحدة فقط عند أول تحميل، حتى لا تعود مع كل تغيير للسورة.
  const initialAyahNumberRef = useRef(initialAyahNumber);
  const hasAppliedInitialAyahRef = useRef(false);

  // ✅ قرّاء متوافقون مع الرواية الحالية
  const reciterPool = useMemo<Reciter[]>(() => {
    const pool = getRecitersByRiwaya(riwaya);
    return pool.length > 0 ? pool : POPULAR_RECITERS;
  }, [riwaya]);

  // ─────── تحميل السورة (مع الرواية) ───────
  useEffect(() => {
    let isCurrent = true;
    setIsLoading(true);
    setLoadError(null);
    setPageMetadataError(null);

    // إيقاف أي تشغيل سابق فورًا عند تغيير السورة أو الرواية
    setPlaybackSession(null);
    setPlaybackError(null);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }

    getSurahWithAyahs(surahNumber, riwaya) // ✅ تمرير الرواية
      .then(async (loadedSurah) => {
        if (!isCurrent) return;
        const prepared: Surah =
          loadedSurah.number === 1
            ? loadedSurah
            : {
                ...loadedSurah,
                ayahs: loadedSurah.ayahs.map((ayah, index) =>
                  index === 0 ? { ...ayah, text: removeOpeningBasmalah(ayah.text) } : ayah,
                ),
              };
        let surahWithPages = prepared;
        if (prepared.ayahs.some((ayah) => typeof ayah.page !== 'number')) {
          try {
            const firstAyahWithoutPage = prepared.ayahs.find(
              (ayah) => typeof ayah.page !== 'number',
            );
            if (firstAyahWithoutPage) {
              await getAyahPageNumber(surahNumber, firstAyahWithoutPage.numberInSurah);
              const ayahs = await Promise.all(
                prepared.ayahs.map(async (ayah) => ({
                  ...ayah,
                  page:
                    typeof ayah.page === 'number'
                      ? ayah.page
                      : await getAyahPageNumber(surahNumber, ayah.numberInSurah),
                })),
              );
              surahWithPages = { ...prepared, ayahs };
            }
          } catch (error) {
            console.error('Unable to load Quran page numbers for memorization:', error);
            if (isCurrent) {
              setPageMetadataError(
                'تعذر تحميل أرقام صفحات المصحف. تحقق من اتصالك بالإنترنت أو اختر عددًا من الآيات لكل وحدة.',
              );
            }
          }
        }

        if (!isCurrent) return;
        setSurah(surahWithPages);

        const pages = [...new Set(surahWithPages.ayahs.map(pageOf))].sort((a, b) => a - b);
        const lastAyah = surahWithPages.ayahs.length;
        const requestedAyah = initialAyahNumberRef.current;
        const startAt =
          !hasAppliedInitialAyahRef.current &&
          requestedAyah &&
          requestedAyah > 0 &&
          requestedAyah <= lastAyah
            ? requestedAyah
            : 1;
        hasAppliedInitialAyahRef.current = true;
        setStartAyah(startAt);
        setEndAyah(lastAyah);
        setStartPage(pages[0] ?? 1);
        setEndPage(pages[pages.length - 1] ?? 1);

        setHiddenAyahCount(0);
        setIsFullRecitation(false);
        setRevealedAyahs(new Set());
        // إنهاء أي جلسة تسميع للمقطع عند تبديل السورة أو الرواية
        void stopRecitation();
        setIsRecordingPassage(false);
        setPassageTranscript('');
        setPassageEvaluation(null);
        setPassageError(null);
        passageTranscriptRef.current = '';
        passageRecordedRef.current = false;
      })
      .catch((error: unknown) => {
        console.error('Unable to load surah for memorization:', error);
        if (isCurrent) {
          setSurah(null);
          setLoadError('تعذر تحميل السورة. تحقق من اتصالك بالإنترنت ثم أعد المحاولة.');
        }
      })
      .finally(() => {
        if (isCurrent) setIsLoading(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [surahNumber, riwaya]);

  // ─────── تشغيل الصوت ───────
  useEffect(() => {
    if (!playbackSession || !surah) return;
    const audio = audioRef.current;
    if (!audio) return;

    const ayahNumber = playbackSession.ayahNumbers[playbackSession.ayahIndex];
    audio.src = getAyahAudioUrl(selectedReciter.id, surah.number, ayahNumber);
    audio.onended = () => {
      if (playbackSession.ayahIndex + 1 < playbackSession.ayahNumbers.length) {
        setPlaybackSession({ ...playbackSession, ayahIndex: playbackSession.ayahIndex + 1 });
      } else if (playbackSession.repetition + 1 < playbackSession.repetitions) {
        setPlaybackSession({
          ...playbackSession,
          ayahIndex: 0,
          repetition: playbackSession.repetition + 1,
        });
      } else {
        setPlaybackSession(null);
      }
    };
    audio.onerror = () => {
      setPlaybackError('تعذر تشغيل التلاوة. جرّب قارئًا آخر أو تحقق من اتصالك بالإنترنت.');
      setPlaybackSession(null);
    };

    void audio.play().catch((error: unknown) => {
      console.warn('Unable to play memorization audio:', error);
      setPlaybackError('تعذر بدء التلاوة. تحقق من اتصالك بالإنترنت وحاول مجددًا.');
      setPlaybackSession(null);
    });

    return () => {
      audio.pause();
      audio.onended = null;
      audio.onerror = null;
    };
  }, [playbackSession, selectedReciter.id, surah]);

  useEffect(
    () => () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.removeAttribute('src');
      }
      void stopRecitation();
    },
    [],
  );

  // فحص توفّر خدمة التعرّف على الكلام لأجل تسميع المقطع كاملًا
  useEffect(() => {
    let isMounted = true;
    checkRecitationAvailability()
      .then((available) => {
        if (isMounted) setPassageAvailability(available ? 'available' : 'unavailable');
      })
      .catch(() => {
        if (isMounted) setPassageAvailability('unavailable');
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // ─────── المشتقات ───────
  const surahPages = useMemo<number[]>(() => {
    if (!surah) return [];
    return [...new Set(surah.ayahs.map(pageOf))].sort((a, b) => a - b);
  }, [surah]);

  const selectedAyahs = useMemo<Ayah[]>(() => {
    if (!surah) return [];
    if (unitSize === 'page') {
      return surah.ayahs.filter((a) => {
        const p = pageOf(a);
        return p >= startPage && p <= endPage;
      });
    }
    return surah.ayahs.filter((a) => a.numberInSurah >= startAyah && a.numberInSurah <= endAyah);
  }, [surah, unitSize, startPage, endPage, startAyah, endAyah]);

  const units = useMemo(
    () => (typeof unitSize === 'number' ? splitIntoUnits(selectedAyahs, unitSize) : []),
    [selectedAyahs, unitSize],
  );

  const pageGroups = useMemo(() => {
    if (unitSize !== 'page') return [] as Array<[number, Ayah[]]>;
    return Array.from(groupByPage(selectedAyahs).entries()).sort(([a], [b]) => a - b);
  }, [selectedAyahs, unitSize]);

  const firstAyahInRange = selectedAyahs[0]?.numberInSurah ?? startAyah;
  const maxAyah = surah?.ayahs.length ?? 1;
  const isPageMode = unitSize === 'page';

  // وضع الشاشة الكاملة متاح لعرض الصفحات فقط؛ نخرج منه تلقائيًا عند تغيير الوحدة.
  useEffect(() => {
    if (!isPageMode) setIsPageImmersive(false);
  }, [isPageMode]);

  // ─────── إجراءات ───────
  const stopPlayback = useCallback(() => {
    setPlaybackSession(null);
    setPlaybackError(null);
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
  }, []);

  // إيقاف جلسة تسميع المقطع وتصفير نتيجتها
  const resetPassageState = useCallback(() => {
    void stopRecitation();
    setIsRecordingPassage(false);
    setPassageTranscript('');
    setPassageEvaluation(null);
    setPassageError(null);
    setPassageAttempt(0);
    setSmartRepeatStatus('idle');
    passageTranscriptRef.current = '';
    passageRecordedRef.current = false;
  }, []);

  const playAyahs = (ayahs: Ayah[], scope: PlaybackSession['scope']) => {
    if (ayahs.length === 0) return;
    setPlaybackError(null);
    setPlaybackSession({
      ayahNumbers: ayahs.map((a) => a.numberInSurah),
      repetitions: repeatCount,
      ayahIndex: 0,
      repetition: 0,
      scope,
    });
  };

  const updateSurah = (number: number) => {
    stopPlayback();
    setSurahNumber(number);
  };

  const updateAyahRange = (start: number, end: number) => {
    stopPlayback();
    resetPassageState();
    setStartAyah(start);
    setEndAyah(end);
    setHiddenAyahCount(0);
    setIsFullRecitation(false);
    setRevealedAyahs(new Set());
  };

  const updatePageRange = (start: number, end: number) => {
    stopPlayback();
    resetPassageState();
    setStartPage(start);
    setEndPage(end);
    setHiddenAyahCount(0);
    setIsFullRecitation(false);
    setRevealedAyahs(new Set());
  };

  const handleUnitSizeChange = (value: string) => {
    stopPlayback();
    resetPassageState();
    setHiddenAyahCount(0);
    setIsFullRecitation(false);
    setRevealedAyahs(new Set());

    if (value === 'page') {
      setUnitSize('page');
      setDisplayMode('mushaf');
    } else {
      setUnitSize(Number(value));
    }
  };

  const toggleRevealedAyah = (ayahNumber: number) => {
    setRevealedAyahs((previous) => {
      const next = new Set(previous);
      if (next.has(ayahNumber)) next.delete(ayahNumber);
      else next.add(ayahNumber);
      return next;
    });
  };

  // ─────── تسميع المقطع كاملًا (جلسة ميكروفون واحدة) ───────
  const handleStartPassageRecitation = useCallback(async () => {
    stopPlayback();
    // إخفاء المقطع أثناء التسميع
    setIsFullRecitation(true);
    setRevealedAyahs(new Set());
    if (isPageMode) setDisplayMode('mushaf');

    setPassageError(null);
    setPassageEvaluation(null);
    setPassageTranscript('');
    passageTranscriptRef.current = '';
    setSmartRepeatStatus('idle');

    const granted = await ensureRecitationPermission();
    if (!granted) {
      setPassageError('لم يُمنح إذن الميكروفون. فعّل الإذن من إعدادات الجهاز ثم أعد المحاولة.');
      return;
    }

    try {
      await startRecitation({
        continuous: true,
        onText: (text) => {
          passageTranscriptRef.current = text;
          setPassageTranscript(text);
          // كشف الآيات تدريجيًا في «المقطع المخفي» كلما سُمِع التسميع.
          const coveredCount = countCoveredAyahs(
            selectedAyahs.map((ayah) => ayah.text),
            text,
          );
          if (coveredCount > 0) {
            setRevealedAyahs((previous) => {
              const next = new Set(previous);
              for (let index = 0; index < coveredCount; index += 1) {
                next.add(selectedAyahs[index].numberInSurah);
              }
              return next.size === previous.size ? previous : next;
            });
          }
        },
        onError: () => setPassageError('تعذّر التعرّف على الصوت. حاول مرة أخرى.'),
      });
      passageStartedAtRef.current = Date.now();
      passageRecordedRef.current = false;
      setIsRecordingPassage(true);
    } catch {
      setPassageError('تعذّر تشغيل الميكروفون. تأكّد من دعم الجهاز لخدمة التعرّف على الكلام.');
      setIsRecordingPassage(false);
    }
  }, [isPageMode, selectedAyahs, stopPlayback]);

  const handleStopPassageRecitation = useCallback(async () => {
    await stopRecitation();
    setIsRecordingPassage(false);

    if (selectedAyahs.length === 0) return;

    const expectedText = selectedAyahs.map((ayah) => ayah.text).join(' ');
    const result = evaluateRecitation(passageTranscriptRef.current, expectedText);
    setPassageEvaluation(result);

    // ── التكرار الذكي حتى الإتقان: بدل عدد ثابت، تُكرَّر محاولة التسميع تلقائيًا
    // حتى بلوغ العتبة المطلوبة أو استنفاد الحد الأقصى للمحاولات. ──
    const reachedTarget = result.accuracy >= SMART_REPEAT_TARGET;
    const canRetry = passageAttempt < SMART_REPEAT_MAX_ATTEMPTS;
    const shouldRepeat = isSmartRepeat && !reachedTarget && canRetry;
    if (isSmartRepeat) {
      setSmartRepeatStatus(reachedTarget ? 'mastered' : shouldRepeat ? 'countdown' : 'exhausted');
    }
    // داخل الحلقة لا نسجّل التقدّم إلا في المحاولة الأخيرة (إتقان أو نفاد المحاولات).
    if (shouldRepeat) return;

    if (passageRecordedRef.current) return;
    passageRecordedRef.current = true;
    const elapsed = Math.max(0, Math.round((Date.now() - passageStartedAtRef.current) / 1000));

    // تسجيل نتيجة كل آية على حدة (بمحاذاة الكلمات بنفس ترتيب المقطع) لخطة المراجعة
    let cursor = 0;
    for (const ayah of selectedAyahs) {
      const wordCount = extractWords(ayah.text).length;
      const slice = result.words.slice(cursor, cursor + wordCount);
      cursor += wordCount;
      const ayahFlawless =
        wordCount > 0 &&
        slice.every((word) => word.status === 'correct' || word.status === 'close');
      const ayahMistakes = slice
        .filter((word) => word.status === 'wrong' || word.status === 'missing')
        .map((word) => ({ expectedWord: word.expectedWord, recitedWord: word.recitedWord ?? '' }));
      recordVerseResult(surahNumber, ayah.numberInSurah, ayahFlawless, ayahMistakes, riwaya);
    }

    addPointsAndVerses(result.isFlawless ? 10 : 4, selectedAyahs.length, elapsed, result.accuracy);
    recordRecitationSession();
    onProgressRecorded?.();
  }, [isSmartRepeat, onProgressRecorded, passageAttempt, riwaya, selectedAyahs, surahNumber]);

  // ── يعيد تشغيل محاولة التسميع تلقائيًا بعد مهلة قصيرة داخل «التكرار الذكي» ──
  useEffect(() => {
    if (smartRepeatStatus !== 'countdown') return;
    const timer = window.setTimeout(() => {
      setPassageAttempt((previous) => previous + 1);
      void handleStartPassageRecitation();
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [smartRepeatStatus, handleStartPassageRecitation]);

  const activeScope = playbackSession?.scope ?? null;
  const activeUnitStart = activeScope === 'unit' ? playbackSession?.ayahNumbers[0] : undefined;

  // بطاقات صفحات المصحف؛ تُستخدم في العرض العادي وفي وضع الشاشة الكاملة.
  const renderPageCards = (measureRef?: React.RefObject<HTMLElement | null>): React.ReactNode => {
    if (!surah) return null;
    return pageGroups.map(([pageNumber, pageAyahs]) => {
      const isPagePlaying =
        activeScope === 'unit' && activeUnitStart === pageAyahs[0].numberInSurah;
      return (
        <FitPageToHeight
          key={pageNumber}
          className="w-full shrink-0 snap-center"
          measureRef={measureRef}
          reservePx={measureRef ? 40 : 48}
        >
          {() => (
            <article className="rounded-2xl border border-stone-200 bg-white p-3 shadow-xs sm:p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-[11px] font-bold text-amber-800">
                    {arabicDigits(pageNumber)}
                  </span>
                  <h3 className="text-sm font-bold text-emerald-900">
                    صفحة {arabicDigits(pageNumber)}
                    <span className="mr-2 font-normal text-stone-500">
                      الآيات {pageAyahs[0].numberInSurah.toLocaleString('ar-EG')}–
                      {pageAyahs[pageAyahs.length - 1].numberInSurah.toLocaleString('ar-EG')}
                    </span>
                  </h3>
                </div>
                <Button
                  size="sm"
                  variant={isPagePlaying ? 'danger' : 'primary'}
                  icon={
                    isPagePlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Headphones className="h-4 w-4" />
                    )
                  }
                  onClick={() => {
                    if (isPagePlaying) stopPlayback();
                    else playAyahs(pageAyahs, 'unit');
                  }}
                  aria-label={isPagePlaying ? 'إيقاف التلاوة' : `استماع إلى صفحة ${pageNumber}`}
                >
                  {isPagePlaying ? 'إيقاف' : 'استمع للصفحة'}
                </Button>
              </div>

              <MushafPage
                ayahs={pageAyahs}
                pageNumber={pageNumber}
                surahNumber={surah.number}
                surahName={surah.name}
                isFullRecitation={isFullRecitation}
                revealedAyahs={revealedAyahs}
                onToggleAyah={toggleRevealedAyah}
              />
            </article>
          )}
        </FitPageToHeight>
      );
    });
  };

  // ═══════════════════════════════════════════════════════════
  // الواجهة
  // ═══════════════════════════════════════════════════════════
  return (
    <div className="mx-auto max-w-5xl space-y-6" dir="rtl">
      <audio ref={audioRef} preload="metadata" className="hidden" />

      {/* رأس التبويب: عنوان + مؤشّر الخطوات المرقّمة */}
      <section className="relative overflow-hidden rounded-3xl bg-emerald-950 px-5 py-6 text-white shadow-sm sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-12 -top-16 h-56 w-56 rounded-full border border-emerald-700/40"
        />
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-amber-200" />
              <h1 className="font-serif text-2xl font-bold leading-tight sm:text-3xl">وضع الحفظ</h1>
            </div>
            <span className="rounded-full border border-emerald-700 bg-emerald-900/70 px-3 py-1 text-xs font-semibold text-amber-200">
              الخطوة {arabicDigits(activeStep)} من {arabicDigits(MEMORIZATION_STEPS.length)}
            </span>
          </div>

          <ol className="grid gap-2 sm:grid-cols-3">
            {MEMORIZATION_STEPS.map((step) => {
              const isActive = activeStep === step.id;
              const isDone = activeStep > step.id;
              const isLocked = step.id > 1 && (!surah || isLoading);
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!isLocked) setActiveStep(step.id);
                    }}
                    disabled={isLocked}
                    aria-current={isActive ? 'step' : undefined}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-right transition-colors',
                      isActive
                        ? 'border-amber-300 bg-emerald-900/80'
                        : isDone
                          ? 'border-emerald-600/60 bg-emerald-900/40 hover:bg-emerald-900/60'
                          : 'border-emerald-800/70 bg-emerald-950/40 hover:bg-emerald-900/40',
                      isLocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold',
                        isActive
                          ? 'bg-amber-300 text-emerald-950'
                          : isDone
                            ? 'bg-emerald-600 text-white'
                            : 'bg-emerald-900 text-emerald-200',
                      )}
                    >
                      {isDone ? <CheckCircle2 className="h-4 w-4" /> : arabicDigits(step.id)}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={cn(
                          'block truncate text-sm font-bold',
                          isActive ? 'text-white' : 'text-emerald-100',
                        )}
                      >
                        {step.title}
                      </span>
                      <span className="block truncate text-[11px] text-emerald-200/70">
                        {step.hint}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {activeStep === 1 && (
        <>
          <section className="grid gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-2 text-sm font-semibold text-stone-700">
              السورة
              <select
                value={surahNumber}
                onChange={(event) => updateSurah(Number(event.target.value))}
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                {allSurahs.map((item) => (
                  <option key={item.number} value={item.number}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>

            {isPageMode ? (
              <>
                <label className="space-y-2 text-sm font-semibold text-stone-700">
                  من الصفحة
                  <select
                    value={startPage}
                    onChange={(event) => {
                      const v = Number(event.target.value);
                      updatePageRange(v, Math.max(v, endPage));
                    }}
                    disabled={isLoading || !surah || surahPages.length === 0}
                    className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
                  >
                    {surahPages.map((p) => (
                      <option key={p} value={p}>
                        {p.toLocaleString('ar-EG')}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2 text-sm font-semibold text-stone-700">
                  إلى الصفحة
                  <select
                    value={endPage}
                    onChange={(event) => {
                      const v = Number(event.target.value);
                      updatePageRange(Math.min(startPage, v), v);
                    }}
                    disabled={isLoading || !surah || surahPages.length === 0}
                    className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
                  >
                    {surahPages.map((p) => (
                      <option key={p} value={p}>
                        {p.toLocaleString('ar-EG')}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                <label className="space-y-2 text-sm font-semibold text-stone-700">
                  من الآية
                  <input
                    type="number"
                    min={1}
                    max={maxAyah}
                    value={startAyah}
                    onChange={(event) => {
                      const v = Math.min(maxAyah, Math.max(1, Number(event.target.value)));
                      updateAyahRange(v, Math.max(endAyah, v));
                    }}
                    disabled={isLoading || !surah}
                    className="min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                  />
                </label>
                <label className="space-y-2 text-sm font-semibold text-stone-700">
                  إلى الآية
                  <input
                    type="number"
                    min={startAyah}
                    max={maxAyah}
                    value={endAyah}
                    onChange={(event) => {
                      const v = Math.min(maxAyah, Math.max(startAyah, Number(event.target.value)));
                      updateAyahRange(Math.min(startAyah, v), v);
                    }}
                    disabled={isLoading || !surah}
                    className="min-h-11 w-full rounded-xl border border-stone-300 px-3 text-sm"
                  />
                </label>
              </>
            )}

            <label className="space-y-2 text-sm font-semibold text-stone-700">
              القارئ
              <select
                value={selectedReciter.id}
                onChange={(event) => {
                  const reciter = reciterPool.find((item) => item.id === event.target.value);
                  if (reciter) {
                    stopPlayback();
                    onSelectReciter(reciter);
                  }
                }}
                className="min-h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm"
              >
                {reciterPool.map((reciter) => (
                  <option key={reciter.id} value={reciter.id}>
                    {reciter.name}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {isLoading && (
            <p
              className="flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white p-4 text-center text-sm text-stone-600"
              role="status"
            >
              <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
              جارٍ تحميل آيات السورة...
            </p>
          )}
          {loadError && (
            <p
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              role="alert"
            >
              {loadError}
            </p>
          )}
        </>
      )}

      {surah && !isLoading && (
        <>
          {activeStep === 1 && (
            <section className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-bold text-stone-900">سورة {surah.name}</h2>
                <p className="mt-1 text-sm text-stone-500">
                  {isPageMode ? (
                    <>
                      الصفحات: {arabicDigits(startPage)}–{arabicDigits(endPage)}
                      {' · '}
                      {selectedAyahs.length.toLocaleString('ar-EG')} آية
                      {' · '}
                      {pageGroups.length.toLocaleString('ar-EG')} صفحة
                    </>
                  ) : (
                    <>
                      المقطع: الآيات {startAyah.toLocaleString('ar-EG')}–
                      {endAyah.toLocaleString('ar-EG')}
                      {' · '}
                      {selectedAyahs.length.toLocaleString('ar-EG')} آية
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex min-h-10 items-center gap-2 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-700">
                  حجم الوحدة
                  <select
                    value={unitSize === 'page' ? 'page' : String(unitSize)}
                    onChange={(event) => handleUnitSizeChange(event.target.value)}
                    className="bg-transparent py-2"
                    aria-label="عدد الآيات في كل وحدة أو صفحة كاملة"
                  >
                    {[1, 2, 3, 4, 5].map((size) => (
                      <option key={size} value={String(size)}>
                        {size.toLocaleString('ar-EG')} آية
                      </option>
                    ))}
                    <option value="page">صفحة كاملة</option>
                  </select>
                </label>
                <label className="flex min-h-10 items-center gap-2 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-700">
                  تكرار الاستماع
                  <select
                    value={repeatCount}
                    onChange={(event) => setRepeatCount(Number(event.target.value))}
                    className="bg-transparent py-2"
                    aria-label="عدد مرات تكرار الاستماع"
                  >
                    {[1, 3, 5].map((count) => (
                      <option key={count} value={count}>
                        {count.toLocaleString('ar-EG')} مرات
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>
          )}

          {activeStep === 2 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-bold text-stone-900">
                    {isPageMode ? 'صفحات المصحف' : 'وحدات الحفظ'}
                  </h2>
                  <p className="mt-1 text-xs text-stone-500">
                    {isPageMode
                      ? 'عرض الصفحات كما في المصحف المطبوع — اضغط رقم الآية للكشف أو الإخفاء'
                      : displayMode === 'cards'
                        ? 'استمع إلى الوحدة وردد الآيات معها'
                        : 'عرض النص كصفحة مصحف — اضغط رقم الآية للكشف أو الإخفاء'}
                  </p>
                </div>

                {!isPageMode && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="flex items-center rounded-lg border border-stone-200 bg-stone-50 p-0.5"
                      role="group"
                      aria-label="طريقة عرض الآيات"
                    >
                      <button
                        type="button"
                        onClick={() => setDisplayMode('cards')}
                        aria-pressed={displayMode === 'cards'}
                        className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold transition-colors ${
                          displayMode === 'cards'
                            ? 'bg-white text-emerald-800 shadow-sm'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                        title="عرض بطاقات منفصلة"
                      >
                        <LayoutList className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">بطاقات</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDisplayMode('mushaf')}
                        aria-pressed={displayMode === 'mushaf'}
                        className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold transition-colors ${
                          displayMode === 'mushaf'
                            ? 'bg-white text-emerald-800 shadow-sm'
                            : 'text-stone-500 hover:text-stone-800'
                        }`}
                        title="عرض كصفحة مصحف متصلة"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">مصحف</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setHiddenAyahCount((count) => Math.min(selectedAyahs.length, count + 1))
                      }
                      disabled={hiddenAyahCount >= selectedAyahs.length}
                      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <EyeOff className="h-4 w-4" />
                      إخفاء آية أخرى
                    </button>
                  </div>
                )}

                {isPageMode && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900">
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>وضع صفحة كاملة</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPageImmersive(true)}
                      className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100"
                    >
                      <Maximize2 className="h-4 w-4" />
                      ملء الشاشة
                    </button>
                  </div>
                )}
              </div>

              {isPageMode ? (
                <>
                  <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
                    {pageMetadataError ? (
                      <p
                        className="w-full shrink-0 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"
                        role="alert"
                      >
                        {pageMetadataError}
                      </p>
                    ) : (
                      renderPageCards()
                    )}
                  </div>
                  {!pageMetadataError && pageGroups.length > 1 && (
                    <p className="mt-3 text-center text-[11px] font-medium text-stone-500">
                      اسحب يمينًا ويسارًا للتنقل بين الصفحات ({arabicDigits(pageGroups.length)}{' '}
                      صفحات)
                    </p>
                  )}
                </>
              ) : isFullRecitation && displayMode === 'mushaf' ? (
                <article className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-emerald-900">تسميع المقطع كاملًا</h3>
                    <span className="text-xs text-stone-500">
                      الآيات {startAyah.toLocaleString('ar-EG')}–{endAyah.toLocaleString('ar-EG')}
                    </span>
                  </div>
                  <MushafPassage
                    ayahs={selectedAyahs}
                    startAyah={firstAyahInRange}
                    isFullRecitation={isFullRecitation}
                    hiddenAyahCount={hiddenAyahCount}
                    revealedAyahs={revealedAyahs}
                    onToggleAyah={toggleRevealedAyah}
                  />
                </article>
              ) : (
                units.map((unit, unitIndex) => {
                  const isUnitPlaying =
                    activeScope === 'unit' && activeUnitStart === unit[0].numberInSurah;

                  return (
                    <article
                      key={unit[0].numberInSurah}
                      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
                    >
                      <div className="mb-3 flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold text-emerald-900">
                          الوحدة {(unitIndex + 1).toLocaleString('ar-EG')}
                          <span className="mr-2 font-normal text-stone-500">
                            الآيات {unit[0].numberInSurah.toLocaleString('ar-EG')}–
                            {unit[unit.length - 1].numberInSurah.toLocaleString('ar-EG')}
                          </span>
                        </h3>
                        <Button
                          size="sm"
                          variant={isUnitPlaying ? 'danger' : 'primary'}
                          icon={
                            isUnitPlaying ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Headphones className="h-4 w-4" />
                            )
                          }
                          onClick={() => {
                            if (isUnitPlaying) stopPlayback();
                            else playAyahs(unit, 'unit');
                          }}
                          aria-label={
                            isUnitPlaying ? 'إيقاف التلاوة' : `استماع إلى الوحدة ${unitIndex + 1}`
                          }
                        >
                          {isUnitPlaying ? 'إيقاف' : 'استمع وردد'}
                        </Button>
                      </div>

                      {displayMode === 'cards' ? (
                        <div className="space-y-2">
                          {unit.map((ayah) => {
                            const passageIndex = ayah.numberInSurah - startAyah;
                            const isHidden =
                              isFullRecitation ||
                              passageIndex < hiddenAyahCount ||
                              revealedAyahs.has(ayah.numberInSurah);
                            const shouldMask = isFullRecitation
                              ? !revealedAyahs.has(ayah.numberInSurah)
                              : passageIndex < hiddenAyahCount &&
                                !revealedAyahs.has(ayah.numberInSurah);

                            return (
                              <div
                                key={ayah.numberInSurah}
                                className="flex items-start gap-3 rounded-xl bg-stone-50 p-3 sm:p-4"
                              >
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-emerald-200 bg-white text-xs font-bold text-emerald-800">
                                  {ayah.numberInSurah.toLocaleString('ar-EG')}
                                </span>
                                <p
                                  className={`font-quran flex-1 text-right text-xl leading-[2.2] text-stone-900 sm:text-2xl ${
                                    shouldMask ? 'select-none blur-sm' : ''
                                  }`}
                                >
                                  {ayah.text}
                                </p>
                                {isHidden && (
                                  <button
                                    type="button"
                                    onClick={() => toggleRevealedAyah(ayah.numberInSurah)}
                                    className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[11px] font-semibold text-stone-600 hover:bg-stone-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                                    aria-label={shouldMask ? 'إظهار الآية' : 'إخفاء الآية'}
                                  >
                                    {shouldMask ? (
                                      <Eye className="h-3.5 w-3.5" />
                                    ) : (
                                      <EyeOff className="h-3.5 w-3.5" />
                                    )}
                                    {shouldMask ? 'أظهر' : 'أخفِ'}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <MushafPassage
                          ayahs={unit}
                          startAyah={startAyah}
                          isFullRecitation={isFullRecitation}
                          hiddenAyahCount={hiddenAyahCount}
                          revealedAyahs={revealedAyahs}
                          onToggleAyah={toggleRevealedAyah}
                          compact
                        />
                      )}
                    </article>
                  );
                })
              )}
            </section>
          )}

          {activeStep === 3 && (
            <>
              {isFullRecitation && (
                <article className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-emerald-900">
                      المقطع مخفي — سمّع من ذاكرتك
                    </h3>
                    <span className="text-xs text-stone-500">
                      الآيات {startAyah.toLocaleString('ar-EG')}–{endAyah.toLocaleString('ar-EG')}
                    </span>
                  </div>
                  <MushafPassage
                    ayahs={selectedAyahs}
                    startAyah={firstAyahInRange}
                    isFullRecitation={isFullRecitation}
                    hiddenAyahCount={hiddenAyahCount}
                    revealedAyahs={revealedAyahs}
                    onToggleAyah={toggleRevealedAyah}
                  />
                </article>
              )}

              <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
                <div className="mb-1 flex items-center gap-2">
                  <Mic className="h-5 w-5 text-emerald-700" />
                  <h2 className="font-bold text-stone-900">التسميع الآلي بالصوت</h2>
                </div>
                <p className="mb-4 text-sm leading-6 text-stone-500">
                  سمّع الآيات بصوتك آيةً آية، فيُقارَن كلامك بالنص ويُقيَّم تلقائيًا، مع كشف الأخطاء
                  وتسجيلها في خطة المراجعة.
                </p>
                <RecitationEvaluator
                  ayahs={selectedAyahs}
                  surahNumber={surah.number}
                  surahName={surah.name}
                  riwaya={riwaya}
                  onRecorded={onProgressRecorded}
                />
              </section>

              <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-emerald-900">
                      <Volume2 className="h-5 w-5" />
                      <h2 className="font-bold">تسميع المقطع كاملًا</h2>
                    </div>
                    <p className="mt-1 text-sm leading-6 text-emerald-900/80">
                      اضغط «ابدأ التسميع الكامل» فيُفتح الميكروفون مرة واحدة ويسرد المقطع كاملًا من
                      ذاكرتك متواصلًا، ثم يُقيَّم النص دفعة واحدة.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isRecordingPassage ? (
                      <Button
                        variant="danger"
                        icon={<MicOff className="h-4 w-4" />}
                        onClick={() => void handleStopPassageRecitation()}
                      >
                        <span className="mr-1 inline-block h-2 w-2 animate-pulse rounded-full bg-white" />
                        أوقف وقايّم
                      </Button>
                    ) : (
                      <Button
                        icon={<Mic className="h-4 w-4" />}
                        onClick={() => {
                          setPassageAttempt(1);
                          void handleStartPassageRecitation();
                        }}
                        disabled={passageAvailability !== 'available'}
                      >
                        {passageEvaluation ? 'أعد تسميع المقطع' : 'ابدأ التسميع الكامل'}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      icon={
                        activeScope === 'passage' ? (
                          <Pause className="h-4 w-4" />
                        ) : (
                          <Play className="h-4 w-4" />
                        )
                      }
                      disabled={isRecordingPassage}
                      onClick={() => {
                        if (activeScope === 'passage') stopPlayback();
                        else playAyahs(selectedAyahs, 'passage');
                      }}
                    >
                      {activeScope === 'passage' ? 'إيقاف' : 'استمع للمقطع'}
                    </Button>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={isSmartRepeat}
                    onClick={() => {
                      setIsSmartRepeat((previous) => !previous);
                      setPassageAttempt(0);
                      setSmartRepeatStatus('idle');
                    }}
                    className={`inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-xs font-bold transition-colors ${
                      isSmartRepeat
                        ? 'border-emerald-400 bg-emerald-100 text-emerald-900'
                        : 'border-emerald-200 bg-white/70 text-emerald-800 hover:bg-white'
                    }`}
                  >
                    <Repeat className="h-4 w-4" />
                    التكرار الذكي حتى الإتقان
                    <span className="font-normal opacity-80">
                      {arabicDigits(SMART_REPEAT_TARGET)}٪ · حتى{' '}
                      {arabicDigits(SMART_REPEAT_MAX_ATTEMPTS)} محاولات
                    </span>
                  </button>
                  {isSmartRepeat && passageAttempt > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
                      المحاولة {arabicDigits(Math.min(passageAttempt, SMART_REPEAT_MAX_ATTEMPTS))}{' '}
                      من {arabicDigits(SMART_REPEAT_MAX_ATTEMPTS)}
                    </span>
                  )}
                </div>

                {isSmartRepeat && smartRepeatStatus === 'countdown' && (
                  <p
                    className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900"
                    aria-live="polite"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" />
                    لم تبلغ {arabicDigits(SMART_REPEAT_TARGET)}٪ بعد. استعد… تبدأ المحاولة التالية
                    تلقائيًا.
                  </p>
                )}
                {isSmartRepeat && smartRepeatStatus === 'mastered' && (
                  <p
                    className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-100 p-3 text-xs leading-6 font-semibold text-emerald-900"
                    aria-live="polite"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    أُتقن التسميع في المحاولة {arabicDigits(passageAttempt)} بعد بلوغ{' '}
                    {arabicDigits(SMART_REPEAT_TARGET)}٪. أوقفنا التكرار تلقائيًا.
                  </p>
                )}
                {isSmartRepeat && smartRepeatStatus === 'exhausted' && (
                  <p
                    className="mt-3 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-100 p-3 text-xs leading-6 font-semibold text-amber-900"
                    aria-live="polite"
                  >
                    <AlertTriangle className="h-4 w-4" />
                    بلغت الحد الأقصى ({arabicDigits(SMART_REPEAT_MAX_ATTEMPTS)} محاولات) دون الوصول
                    إلى {arabicDigits(SMART_REPEAT_TARGET)}٪. راجع المقطع ثم أعد المحاولة.
                  </p>
                )}

                {passageAvailability === 'unavailable' && (
                  <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-900">
                    التسميع الصوتي غير متاح على هذا الجهاز. ثبّت تطبيق الجوال وتأكّد من دعم خدمة
                    التعرّف على الكلام بالعربية.
                  </p>
                )}
                {passageError && (
                  <p
                    className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs leading-6 text-rose-800"
                    role="alert"
                  >
                    {passageError}
                  </p>
                )}

                {isRecordingPassage && (
                  <div
                    className="mt-4 rounded-xl border border-emerald-200 bg-white/70 p-3"
                    aria-live="polite"
                  >
                    {passageTranscript ? (
                      <p dir="rtl" className="font-quran text-lg leading-8 text-stone-800">
                        {passageTranscript}
                      </p>
                    ) : (
                      <p className="flex items-center gap-2 text-sm text-emerald-900/70">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        جارٍ الاستماع… سمّع المقطع كاملًا من ذاكرتك دون توقف.
                      </p>
                    )}
                  </div>
                )}

                {passageEvaluation && !isRecordingPassage && (
                  <div className="mt-4 space-y-3">
                    <div
                      className={`rounded-2xl border p-4 ${passageAccuracyTone(passageEvaluation.accuracy)}`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold opacity-80">دقة تسميع المقطع</p>
                          <p className="text-3xl font-bold">
                            {arabicDigits(passageEvaluation.accuracy)}٪
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-bold">
                          {passageEvaluation.isFlawless ? (
                            <>
                              <CheckCircle2 className="h-4 w-4" />
                              تسميع متقن
                            </>
                          ) : (
                            'يحتاج مراجعة'
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#a08750] bg-[#fdfaf0] p-4">
                      <p dir="rtl" className="font-quran text-xl leading-[2.4] text-stone-900">
                        {passageEvaluation.words.map((word, wordIndex) => (
                          <span key={wordIndex} className={PASSAGE_WORD_CLASS[word.status]}>
                            {word.expectedWord}{' '}
                          </span>
                        ))}
                      </p>
                    </div>

                    {passageEvaluation.mistakes.length > 0 && (
                      <ul className="space-y-1.5 rounded-xl border border-rose-100 bg-rose-50/60 p-3 text-xs text-rose-900">
                        {passageEvaluation.mistakes.map((mistake, mistakeIndex) => (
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

                {(isFullRecitation || hiddenAyahCount > 0) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-emerald-200 pt-4">
                    <button
                      type="button"
                      onClick={() => {
                        resetPassageState();
                        setIsFullRecitation(false);
                        setHiddenAyahCount(0);
                        setRevealedAyahs(new Set());
                      }}
                      className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      <RotateCcw className="h-4 w-4" />
                      العودة إلى الحفظ
                    </button>
                    {isFullRecitation && (
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedAyahs(new Set(selectedAyahs.map((ayah) => ayah.numberInSurah)))
                        }
                        className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                      >
                        <Eye className="h-4 w-4" />
                        اكشف الإجابات
                      </button>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </>
      )}

      {/* التنقل بين خطوات الحفظ */}
      <nav aria-label="التنقل بين خطوات الحفظ" className="flex items-center justify-between gap-3">
        <Button
          variant="secondary"
          icon={<ChevronRight className="h-4 w-4" />}
          disabled={activeStep === 1}
          onClick={() =>
            setActiveStep((step) => (step > 1 ? ((step - 1) as MemorizationStep) : step))
          }
        >
          السابق
        </Button>
        <span className="text-xs font-semibold text-stone-500">
          {MEMORIZATION_STEPS[activeStep - 1].title} — الخطوة {arabicDigits(activeStep)} من{' '}
          {arabicDigits(MEMORIZATION_STEPS.length)}
        </span>
        <Button
          icon={<ChevronLeft className="h-4 w-4" />}
          disabled={activeStep === 3 || !surah || isLoading}
          onClick={() =>
            setActiveStep((step) => (step < 3 ? ((step + 1) as MemorizationStep) : step))
          }
        >
          التالي
        </Button>
      </nav>

      {playbackError && (
        <p
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          role="alert"
        >
          {playbackError}
        </p>
      )}

      {/* وضع الشاشة الكاملة لعرض الصفحات: يخفي كل العناصر المحيطة لإتاحة أكبر مساحة وخط أوضح. */}
      {isPageMode && isPageImmersive && surah && !isLoading && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-stone-100"
          dir="rtl"
          style={{
            // التطبيق يعمل بنمط Edge-to-Edge، لذا نُزيح المحتوى بعيدًا عن شريط الحالة
            // وشريط التنقل حتى لا يبتلع النظام لمس زر «خروج».
            paddingTop: 'env(safe-area-inset-top, 0px)',
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
          }}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 bg-white px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-[11px] font-bold text-amber-800">
                {arabicDigits(pageGroups.length)}
              </span>
              <div className="leading-tight">
                <p className="text-sm font-bold text-emerald-900">سورة {surah.name}</p>
                <p className="text-[11px] text-stone-500">
                  الصفحات {arabicDigits(startPage)}–{arabicDigits(endPage)}
                </p>
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              icon={<Minimize2 className="h-4 w-4" />}
              onClick={() => setIsPageImmersive(false)}
            >
              خروج
            </Button>
          </div>

          <div
            ref={(el) => {
              immersiveMeasureRef.current = el;
            }}
            className="flex-1 min-h-0 overflow-y-auto px-2 py-2"
          >
            <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2">
              {pageMetadataError ? (
                <p
                  className="w-full shrink-0 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900"
                  role="alert"
                >
                  {pageMetadataError}
                </p>
              ) : (
                renderPageCards(immersiveMeasureRef)
              )}
            </div>
            {!pageMetadataError && pageGroups.length > 1 && (
              <p className="mt-2 text-center text-[11px] font-medium text-stone-500">
                اسحب يمينًا ويسارًا للتنقل بين الصفحات
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
