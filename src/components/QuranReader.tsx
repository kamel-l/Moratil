import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Info, Loader2, Palette } from 'lucide-react';
import type { Riwaya } from '../types/quran';
import type { RiwayahSurahMeta } from '../data/riwayat';
import {
  getAyahTafsir,
  getAyahTajweed,
  getQuranPage,
  loadTajweed,
  PRELOADED_SURAHS,
  type QuranPageAyah,
  type TajweedRule,
  type TajweedRun,
} from '../data/quranData';
import { removeOpeningBasmalah } from '../utils/arabicUtils';
import { Button, FitPageToHeight, Modal } from './ui';

/** العدد الثابت لصفحات المصحف في مصحف المدينة. */
const TOTAL_PAGES = 604;
/** أدنى إزاحة أفقية (بكسل) تُعتبر سحبًا مقصودًا لتغيير الصفحة. */
const SWIPE_THRESHOLD = 48;
const STANDARD_BASMALAH = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';

function arabicDigits(n: number | string): string {
  return String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

/**
 * نصّ الآية كما يُعرض في المصحف. نصّ رواية حفص يضمّ البسملة داخل الآية الأولى،
 * فنزيلها لعرضها مستقلّة كما في المصحف.
 */
function ayahDisplayText(ayah: QuranPageAyah): string {
  const startsSurah = ayah.numberInSurah === 1;
  const isFirstSurah = ayah.surahNumber === 1;
  return startsSurah && !isFirstSurah ? removeOpeningBasmalah(ayah.text) : ayah.text;
}

interface QuranReaderProps {
  riwaya: Riwaya;
  allSurahs: readonly RiwayahSurahMeta[];
}

// ═══════════════════════════════════════════════════════════════
// عرض صفحة المصحف
// ═══════════════════════════════════════════════════════════════
/**
 * يبني نصّ الآية مقطّعًا إلى مقاطع ملوّنة حسب أحكام التجويد. أطوال المقاطع
 * محسوبة على نصّ حفص نفسه، لذا تُقسَّم محارف النصّ بالترتيب دون أي بحث.
 */
function renderTajweedAyah(
  text: string,
  runs: TajweedRun[],
  colorByCode: Map<string, string>,
): React.ReactNode[] {
  const chars = [...text];
  const nodes: React.ReactNode[] = [];
  let index = 0;

  runs.forEach((run, runIndex) => {
    const slice = chars.slice(index, index + run.length).join('');
    index += run.length;
    if (slice === '') return;
    const color = run.code ? colorByCode.get(run.code) : undefined;
    nodes.push(
      color ? (
        <span key={runIndex} style={{ color }}>
          {slice}
        </span>
      ) : (
        slice
      ),
    );
  });

  if (index < chars.length) nodes.push(chars.slice(index).join(''));
  return nodes;
}

interface MushafPageViewProps {
  ayahs: QuranPageAyah[];
  pageNumber: number;
  surahMetaByNumber: Map<number, RiwayahSurahMeta>;
  onAyahClick?: (ayah: QuranPageAyah) => void;
  /** تفعيل تلوين أحكام التجويد (يغيّر خلفية الصفحة إلى نمط فاتح). */
  tajweed?: boolean;
  /** خريطة رمز الحكم إلى لونه. */
  tajweedColors?: Map<string, string>;
  /** مقاطع التجويد لكل آية بمفتاح `سورة:آية`. */
  tajweedByAyah?: Map<string, TajweedRun[]>;
}

const MushafPageView: React.FC<MushafPageViewProps> = ({
  ayahs,
  pageNumber,
  surahMetaByNumber,
  onAyahClick,
  tajweed = false,
  tajweedColors,
  tajweedByAyah,
}) => (
  <div className={`mushaf-page mx-auto w-full max-w-3xl${tajweed ? ' mushaf-page--tajweed' : ''}`}>
    <div className="mushaf-page-inner">
      <div
        dir="rtl"
        className="mushaf-text font-quran"
        style={{ fontSize: 'var(--mushaf-font, 1.3rem)' }}
      >
        {ayahs.map((ayah) => {
          const startsSurah = ayah.numberInSurah === 1;
          const isFirstSurah = ayah.surahNumber === 1;
          const meta = surahMetaByNumber.get(ayah.surahNumber);
          const showBasmalah = startsSurah && !isFirstSurah && ayah.surahNumber !== 9;
          const basmalah = showBasmalah ? (meta?.standaloneBasmalah ?? STANDARD_BASMALAH) : null;
          const ayahText = ayahDisplayText(ayah);
          const runs = tajweed
            ? tajweedByAyah?.get(`${ayah.surahNumber}:${ayah.numberInSurah}`)
            : undefined;

          return (
            <React.Fragment key={`${ayah.surahNumber}:${ayah.numberInSurah}`}>
              {startsSurah && <div className="mushaf-surah-band">سورة {ayah.surahName}</div>}
              {basmalah && <div className="mushaf-bismillah">{basmalah}</div>}
              <span>
                {runs && tajweedColors
                  ? renderTajweedAyah(ayahText, runs, tajweedColors)
                  : ayahText}
              </span>
              <button
                type="button"
                className="mushaf-ayah-num"
                aria-label={`عرض تفسير الآية ${arabicDigits(ayah.numberInSurah)}`}
                title="عرض التفسير"
                onClick={() => onAyahClick?.(ayah)}
              >
                {arabicDigits(ayah.numberInSurah)}
              </button>{' '}
            </React.Fragment>
          );
        })}
      </div>

      <div className="mushaf-page-footer">
        <span>﴿</span>
        <span>{arabicDigits(pageNumber)}</span>
        <span>﴾</span>
      </div>
    </div>
  </div>
);

// ═══════════════════════════════════════════════════════════════
// قارئ المصحف الموحّد
// ═══════════════════════════════════════════════════════════════
export const QuranReader: React.FC<QuranReaderProps> = ({ riwaya, allSurahs }) => {
  const [page, setPage] = useState(1);
  const [ayahs, setAyahs] = useState<QuranPageAyah[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tafsirAyah, setTafsirAyah] = useState<QuranPageAyah | null>(null);
  const [tafsirText, setTafsirText] = useState<string | null>(null);
  const [tafsirState, setTafsirState] = useState<'loading' | 'ready' | 'error'>('ready');
  const [tajweedEnabled, setTajweedEnabled] = useState(false);
  const [tajweedRules, setTajweedRules] = useState<TajweedRule[]>([]);
  const [tajweedByAyah, setTajweedByAyah] = useState<Map<string, TajweedRun[]>>(new Map());
  const [legendOpen, setLegendOpen] = useState(false);

  const measureRef = useRef<HTMLDivElement>(null);
  // نقطة بداية اللمس لتحديد اتجاه السحب (تنقّل بالسحب فقط على الجوال).
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const surahMetaByNumber = useMemo(() => {
    const map = new Map<number, RiwayahSurahMeta>();
    for (const surah of allSurahs) map.set(surah.number, surah);
    return map;
  }, [allSurahs]);

  // تبديل الرواية يغيّر ترتيب الصفحات، فنعود إلى أول المصحف.
  useEffect(() => {
    setPage(1);
    setTajweedEnabled(false);
  }, [riwaya]);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setError(null);

    getQuranPage(page, riwaya)
      .then((result) => {
        if (!isMounted) return;
        setAyahs(result);
        setIsLoading(false);
      })
      .catch((cause: unknown) => {
        if (!isMounted) return;
        setError(cause instanceof Error ? cause.message : 'تعذّر تحميل صفحة المصحف.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [page, riwaya]);

  // التفسير الميسّر مُرقَّم بترقيم رواية حفص، فلا يُطلب في رواية أخرى.
  const tafsirSupported = riwaya === 'hafs';

  // تحميل تفسير الآية المختارة عند فتح نافذة التفسير.
  useEffect(() => {
    if (!tafsirAyah) return;
    if (!tafsirSupported) {
      setTafsirText(null);
      setTafsirState('ready');
      return;
    }
    let isMounted = true;
    setTafsirText(null);
    setTafsirState('loading');
    getAyahTafsir(tafsirAyah.surahNumber, tafsirAyah.numberInSurah)
      .then((text) => {
        if (!isMounted) return;
        setTafsirText(text);
        setTafsirState('ready');
      })
      .catch(() => {
        if (!isMounted) return;
        setTafsirState('error');
      });
    return () => {
      isMounted = false;
    };
  }, [tafsirAyah, tafsirSupported]);

  const tafsirWordMeanings = useMemo(() => {
    if (!tafsirAyah || !tafsirSupported) return [];
    return (
      PRELOADED_SURAHS[tafsirAyah.surahNumber]?.ayahs[tafsirAyah.numberInSurah - 1]
        ?.keyWordsMeaning ?? []
    );
  }, [tafsirAyah, tafsirSupported]);

  // ملف أحكام التجويد مبنيّ على ترقيم رواية حفص ونصّها، فلا يُتاح في رواية أخرى.
  const tajweedSupported = riwaya === 'hafs';

  // تُحمَّل دلالة الألوان (رمز الحكم إلى لونه) عند تشغيل التلوين أول مرة.
  useEffect(() => {
    if (!tajweedEnabled) return;
    let isMounted = true;
    loadTajweed()
      .then((document) => {
        if (isMounted) setTajweedRules(document.legend);
      })
      .catch(() => {
        if (isMounted) setTajweedEnabled(false);
      });
    return () => {
      isMounted = false;
    };
  }, [tajweedEnabled]);

  // تُحمَّل مقاطع التجويد لآيات الصفحة المعروضة فقط عند تفعيل التلوين.
  useEffect(() => {
    if (!tajweedEnabled || !tajweedSupported || ayahs.length === 0) {
      setTajweedByAyah(new Map());
      return;
    }
    let isMounted = true;
    Promise.all(
      ayahs.map((ayah) =>
        getAyahTajweed(ayah.surahNumber, ayah.numberInSurah)
          .then((runs) => [ayah, runs] as const)
          .catch(() => [ayah, null] as const),
      ),
    ).then((entries) => {
      if (!isMounted) return;
      const map = new Map<string, TajweedRun[]>();
      for (const [ayah, runs] of entries) {
        if (runs) map.set(`${ayah.surahNumber}:${ayah.numberInSurah}`, runs);
      }
      setTajweedByAyah(map);
    });
    return () => {
      isMounted = false;
    };
  }, [ayahs, tajweedEnabled, tajweedSupported]);

  const tajweedColorByCode = useMemo(() => {
    const map = new Map<string, string>();
    for (const rule of tajweedRules) map.set(rule.code, rule.color);
    return map;
  }, [tajweedRules]);

  const goToPage = useCallback((next: number) => {
    setPage(Math.min(TOTAL_PAGES, Math.max(1, next)));
  }, []);

  // التنقّل بين الصفحات بالسحب باللمس فقط: السحب يمينًا يعرض التالية، ويسارًا السابقة.
  const handleTouchStart = (event: React.TouchEvent) => {
    const touch = event.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    // نتجاهل السحب القصير أو الرأسي حتى لا يتعارض مع التمرير.
    if (Math.abs(dx) < SWIPE_THRESHOLD || Math.abs(dx) < Math.abs(dy)) return;
    goToPage(dx > 0 ? page + 1 : page - 1);
  };

  const currentSurahName = ayahs[0]?.surahName ?? '';
  const currentJuz = ayahs[0]?.juz ?? 0;

  const navButtonClass =
    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-jade-100 transition-colors hover:border-gold-400/40 hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer';

  const jumpButtonClass =
    'inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-gold-400/30 bg-gold-400/10 px-3 text-xs font-bold text-gold-200 transition-colors hover:border-gold-400/60 hover:bg-gold-400/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 cursor-pointer';

  const activeButtonClass =
    'inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-gold-400 bg-gold-400/25 px-3 text-xs font-bold text-white transition-colors hover:bg-gold-400/35 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400 cursor-pointer';

  return (
    <div className="flex h-full flex-col gap-3">
      {/* شريط التنقّل: يعرض رقم الصفحة والسورة الحالية وإعداد تلوين التجويد.
          التنقّل بين الصفحات بالسحب باللمس فقط. */}
      <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3 py-2">
        <span className="min-w-[7.5rem] text-center text-xs font-bold text-white sm:text-sm">
          صفحة {arabicDigits(page)} / {arabicDigits(TOTAL_PAGES)}
        </span>

        <div className="min-w-0 flex-1 truncate text-xs text-jade-100/70">
          {currentSurahName && (
            <>
              سورة {currentSurahName} · الجزء {arabicDigits(currentJuz)}
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {tajweedSupported && (
            <button
              type="button"
              className={tajweedEnabled ? activeButtonClass : jumpButtonClass}
              aria-pressed={tajweedEnabled}
              onClick={() => setTajweedEnabled((value) => !value)}
              title="تلوين أحكام التجويد"
            >
              <Palette className="h-4 w-4" />
              التجويد
            </button>
          )}
          {tajweedEnabled && (
            <button
              type="button"
              className={navButtonClass}
              onClick={() => setLegendOpen(true)}
              aria-label="دلالة ألوان أحكام التجويد"
              title="دلالة الألوان"
            >
              <Info className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* مساحة عرض الصفحة — تُقاس لضبط حجم الخط تلقائيًا ليتّسع الارتفاع المتاح */}
      <div
        ref={measureRef}
        className="relative min-h-0 flex-1"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {isLoading ? (
          <div
            className="flex h-full items-center justify-center gap-2 text-gold-300"
            role="status"
          >
            <Loader2 className="h-5 w-5 animate-spin" />
            جارٍ تحميل صفحة المصحف...
          </div>
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-sm text-rose-200">{error}</p>
            <Button variant="accent" size="sm" onClick={() => goToPage(page)}>
              إعادة المحاولة
            </Button>
          </div>
        ) : (
          <FitPageToHeight
            measureRef={measureRef}
            reservePx={8}
            className="flex h-full items-center justify-center"
          >
            {() => (
              <MushafPageView
                ayahs={ayahs}
                pageNumber={page}
                surahMetaByNumber={surahMetaByNumber}
                onAyahClick={setTafsirAyah}
                tajweed={tajweedEnabled}
                tajweedColors={tajweedColorByCode}
                tajweedByAyah={tajweedByAyah}
              />
            )}
          </FitPageToHeight>
        )}
      </div>

      <p className="shrink-0 text-center text-[11px] font-medium text-jade-100/50">
        اسحب يمينًا ويسارًا للتنقل بين الصفحات
      </p>

      {/* التفسير الميسّر للآية */}
      <Modal
        open={tafsirAyah !== null}
        onClose={() => setTafsirAyah(null)}
        title={
          tafsirAyah
            ? `سورة ${tafsirAyah.surahName} · الآية ${arabicDigits(tafsirAyah.numberInSurah)}`
            : 'التفسير'
        }
        description="التفسير الميسّر"
        icon={<BookOpen className="h-5 w-5" />}
        size="md"
      >
        {tafsirAyah && (
          <div className="space-y-4">
            <div
              dir="rtl"
              className="rounded-2xl border border-emerald-100 bg-emerald-50/70 px-4 py-3"
            >
              <p className="font-quran text-lg leading-loose text-stone-900">
                {ayahDisplayText(tafsirAyah)}
              </p>
            </div>

            <div>
              <h4 className="mb-1.5 text-xs font-bold text-emerald-800">التفسير الميسّر</h4>
              {!tafsirSupported ? (
                <p className="text-sm text-stone-500">
                  التفسير متوفّر حاليًا لرواية حفص عن عاصم فقط.
                </p>
              ) : tafsirState === 'loading' ? (
                <div className="flex items-center gap-2 text-stone-500" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  جارٍ تحميل التفسير...
                </div>
              ) : tafsirState === 'error' ? (
                <p className="text-sm text-rose-600">تعذّر تحميل التفسير لهذه الآية.</p>
              ) : tafsirText ? (
                <p dir="rtl" className="text-sm leading-loose text-stone-700">
                  {tafsirText}
                </p>
              ) : (
                <p className="text-sm text-stone-500">لا يتوفّر تفسير لهذه الآية.</p>
              )}
            </div>

            {tafsirWordMeanings.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-xs font-bold text-emerald-800">معاني الكلمات</h4>
                <ul className="space-y-1.5">
                  {tafsirWordMeanings.map((item) => (
                    <li
                      key={`${item.word}:${item.meaning}`}
                      className="flex items-start gap-2 rounded-xl bg-stone-50 px-3 py-1.5 text-sm"
                    >
                      <span className="font-quran font-bold text-stone-900">{item.word}</span>
                      <span className="text-stone-600">{item.meaning}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* دلالة ألوان أحكام التجويد */}
      <Modal
        open={legendOpen}
        onClose={() => setLegendOpen(false)}
        title="دلالة أحكام التجويد"
        description="ألوان الأحكام المستخدمة في تلوين النص"
        icon={<Palette className="h-5 w-5" />}
        size="md"
      >
        {tajweedRules.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-8 text-stone-500" role="status">
            <Loader2 className="h-5 w-5 animate-spin" />
            جارٍ تحميل الدلالة...
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {tajweedRules.map((rule) => (
              <li
                key={rule.code}
                className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-3 py-2"
              >
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-stone-300"
                  style={{ backgroundColor: rule.color }}
                  aria-hidden="true"
                />
                <span className="text-sm text-stone-700">{rule.nameAr}</span>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
};
