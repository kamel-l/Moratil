/**
 * Comprehensive Arabic text processing and Quranic speech-to-text matching utilities
 */

// Regex for Quranic Tashkeel and diacritical marks
const TASHKEEL_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g;
const NON_ARABIC_OR_SYMBOLS =
  /[\u0600-\u060F\u061B\u061F\u06D4\uFD3E\uFD3F«»()0-9٠-٩.,?!:;'"\-—_\n\r]/g;

/**
 * Removes all diacritics, pause marks, stop signs and non-essential Quranic annotations
 */
export function removeTashkeel(text: string): string {
  if (!text) return '';
  return text
    .replace(TASHKEEL_REGEX, '')
    .replace(/\u0640/g, '') // Remove tatweel (kashida)
    .replace(/\u0671/g, 'ا') // Waslah alef
    .trim();
}

/**
 * Normalizes Arabic letters for flexible phonetic speech matching
 * (e.g., handles Alef variants, Taa Marbuta, Yaa/Alef Maqsura)
 */
export function normalizeArabicText(text: string): string {
  if (!text) return '';
  let str = removeTashkeel(text);

  // Replace symbols, verse numbers and brackets
  str = str.replace(NON_ARABIC_OR_SYMBOLS, ' ');

  // Normalize Alef variants: أ إ آ ٱ -> ا
  str = str.replace(/[أإآٱ]/g, 'ا');

  // Normalize Taa Marbuta & Haa: ة -> ه
  str = str.replace(/ة/g, 'ه');

  // Normalize Yaa variants: ى -> ي
  str = str.replace(/ى/g, 'ي');

  // Normalize Waw with Hamza: ؤ -> و
  str = str.replace(/ؤ/g, 'و');

  // Normalize Yaa with Hamza: ئ -> ي
  str = str.replace(/ئ/g, 'ي');

  // Normalize multiple spaces
  str = str.replace(/\s+/g, ' ').trim();

  return str;
}

export function removeOpeningBasmalah(text: string): string {
  const basmalahWords = ['بسم', 'الله', 'الرحمن', 'الرحيم'];
  const words = [...text.matchAll(/\S+/gu)];

  if (
    words.length < basmalahWords.length ||
    !basmalahWords.every((word, index) => normalizeArabicText(words[index][0]) === word)
  ) {
    return text;
  }

  const lastBasmalahWord = words[basmalahWords.length - 1];
  return text.slice((lastBasmalahWord.index ?? 0) + lastBasmalahWord[0].length).trimStart();
}

/**
 * Splits Quranic text into an array of words, preserving the original diacritized word
 * alongside its clean normalized counterpart for accurate matching.
 */
export interface QuranWordMeta {
  index: number;
  original: string;
  normalized: string;
}

/**
 * حرف عربي مقروء (دون الحركات وعلامات الضبط).
 * يُستخدم لاستبعاد اصطلاحات ضبط المصحف القائمة بذاتها (مثل ۛ وۖ و۩) من تقطيع الكلمات،
 * فهي ليست كلمات تُقرأ ولا يصحّ انتظار سماعها من المتلوّ.
 */
const ARABIC_LETTER_REGEX = /[\u0621-\u064A\u066E-\u06D3]/;

export function extractWords(verseText: string): QuranWordMeta[] {
  if (!verseText) return [];
  // Clean decorative brackets or verse numbers if any in the original text
  const cleanOriginal = verseText.replace(/[\u06dd\ufd3e\ufd3f0-9٠-٩()]/g, ' ').trim();
  const rawWords = cleanOriginal.split(/\s+/).filter((w) => w.length > 0);

  return (
    rawWords
      // اصطلاحات الضبط المفردة ليست كلمات؛ تُستبعد قبل الاحتساب والمقارنة.
      .filter((word) => ARABIC_LETTER_REGEX.test(word))
      .map((word, index) => {
        return {
          index,
          original: word,
          normalized: normalizeArabicText(word),
        };
      })
  );
}

/**
 * Levenshtein distance algorithm for calculating string similarity
 */
export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, // deletion
        dp[i][j - 1] + 1, // insertion
        dp[i - 1][j - 1] + cost, // substitution
      );
    }
  }

  return dp[m][n];
}

/**
 * Computes similarity percentage between 0 and 1
 */
export function wordSimilarity(word1: string, word2: string): number {
  const w1 = normalizeArabicText(word1);
  const w2 = normalizeArabicText(word2);

  if (w1 === w2) return 1.0;
  if (!w1 || !w2) return 0;

  // Handle common Arabic prefixes like "و" (and) or "ف" (so) or "ب" (with)
  if (w1.length > 3 && w2.length > 3) {
    if (w1.startsWith('و') && w1.slice(1) === w2) return 0.95;
    if (w2.startsWith('و') && w2.slice(1) === w1) return 0.95;
    if (w1.startsWith('ف') && w1.slice(1) === w2) return 0.95;
    if (w2.startsWith('ف') && w2.slice(1) === w1) return 0.95;
    if (w1.startsWith('ال') && w1.slice(2) === w2) return 0.92;
    if (w2.startsWith('ال') && w2.slice(2) === w1) return 0.92;
  }

  const maxLen = Math.max(w1.length, w2.length);
  const distance = levenshteinDistance(w1, w2);
  return Math.max(0, (maxLen - distance) / maxLen);
}

export interface SimilarAyahCandidate {
  surahNumber: number;
  surahName: string;
  numberInSurah: number;
  text: string;
  sharedWords: string[];
  similarity: number;
}

function normalizedVerseWords(text: string): string[] {
  return normalizeArabicText(text)
    .split(/\s+/)
    .map((word) => {
      if (word.length > 4 && word.startsWith('و')) return word.slice(1);
      if (word.length > 5 && word.startsWith('ال')) return word.slice(2);
      return word;
    })
    .filter((word) => word.length >= 3);
}

export function findSimilarAyahs(
  sourceText: string,
  ayahs: Omit<SimilarAyahCandidate, 'sharedWords' | 'similarity'>[],
  sourceSurahNumber: number,
  sourceAyahNumber: number,
  limit = 5,
): SimilarAyahCandidate[] {
  const sourceWords = normalizedVerseWords(sourceText);
  const sourceWordSet = new Set(sourceWords);
  if (sourceWordSet.size < 2) return [];

  return ayahs
    .filter(
      (ayah) => ayah.surahNumber !== sourceSurahNumber || ayah.numberInSurah !== sourceAyahNumber,
    )
    .map((ayah) => {
      const candidateWords = normalizedVerseWords(ayah.text);
      const candidateWordSet = new Set(candidateWords);
      const sharedWords = [...sourceWordSet].filter((word) => candidateWordSet.has(word));
      const denominator = sourceWordSet.size + candidateWordSet.size - sharedWords.length;
      const overlap =
        candidateWordSet.size > 0
          ? sharedWords.length / Math.min(sourceWordSet.size, candidateWordSet.size)
          : 0;
      const jaccard = denominator > 0 ? sharedWords.length / denominator : 0;

      return {
        ...ayah,
        sharedWords,
        similarity: overlap * 0.7 + jaccard * 0.3,
      };
    })
    .filter((ayah) => ayah.sharedWords.length >= 2 && ayah.similarity >= 0.3)
    .sort((a, b) => b.similarity - a.similarity || b.sharedWords.length - a.sharedWords.length)
    .slice(0, Math.max(1, limit));
}

// ────────────────────────────────────────────────────────────
// تقييم التسميع (مقارنة الكلام المنطوق بنص الآية)
// ────────────────────────────────────────────────────────────

/** حالة الكلمة المنطوقة مقارنة بما هو متوقع في الآية. */
export type RecitationWordStatus = 'correct' | 'close' | 'wrong' | 'missing';

export interface RecitationWordResult {
  status: RecitationWordStatus;
  /** الكلمة الأصلية من الآية (بالتشكيل). */
  expectedWord: string;
  /** ما التقطه التعرّف الصوتي؛ يكون null عند الكلمة الناقصة. */
  recitedWord: string | null;
  /** نسبة التشابه 0–1. */
  similarity: number;
}

export interface RecitationEvaluation {
  /** الدقة من 0 إلى 100 محسوبة على عدد كلمات الآية. */
  accuracy: number;
  /** تسميع متقن: كل كلمات الآية مطابقة دون خطأ ولا نقص. */
  isFlawless: boolean;
  expectedWordCount: number;
  matchedWordCount: number;
  extraWordCount: number;
  /** نتيجة كل كلمة من كلمات الآية بالترتيب نفسه. */
  words: RecitationWordResult[];
  /** كلمات زائدة نطق بها القارئ ولم ترد في الآية. */
  extras: string[];
  mistakes: { expectedWord: string; recitedWord: string }[];
}

/** تجاوز هذا التشابه يجعل الكلمة تُعتبر مطابقة (وإن كانت ليست مطابقة تمامًا). */
const RECITATION_MATCH_THRESHOLD = 0.6;
/** تجاوز هذا التشابه يجعل الكلمة مطابقة تمامًا. */
const RECITATION_CORRECT_THRESHOLD = 0.85;
/** الحد الأدنى للتشابه لاعتبار الكلمة المنطوقة بديلًا خاطئًا عن الكلمة الناقصة. */
const RECITATION_LOOSE_THRESHOLD = 0.4;

/**
 * يقارن نصًا منطوقًا (من التعرّف الصوتي) بنص آية ويُنتج تقييمًا تفصيليًا
 * لكل كلمة: مطابقة، قريبة، خاطئة، أو ناقصة، إضافة إلى الدقة والأخطاء.
 */
export function evaluateRecitation(
  recitedText: string,
  expectedText: string,
): RecitationEvaluation {
  const expectedWords = extractWords(expectedText);
  const recitedWords = extractWords(recitedText);
  const m = expectedWords.length;
  const n = recitedWords.length;

  const buildResult = (words: RecitationWordResult[], extras: string[]): RecitationEvaluation => {
    const matchedWordCount = words.filter(
      (word) => word.status === 'correct' || word.status === 'close',
    ).length;
    const score = words.reduce(
      (total, word) => total + (word.status === 'correct' ? 1 : word.status === 'close' ? 0.8 : 0),
      0,
    );
    const accuracy = m > 0 ? Math.round((score / m) * 100) : 0;
    const mistakes = words
      .filter((word) => word.status === 'wrong' || word.status === 'missing')
      .map((word) => ({ expectedWord: word.expectedWord, recitedWord: word.recitedWord ?? '' }));
    return {
      accuracy,
      isFlawless: m > 0 && matchedWordCount === m,
      expectedWordCount: m,
      matchedWordCount,
      extraWordCount: extras.length,
      words,
      extras,
      mistakes,
    };
  };

  const allMissing = expectedWords.map<RecitationWordResult>((word) => ({
    status: 'missing',
    expectedWord: word.original,
    recitedWord: null,
    similarity: 0,
  }));

  if (m === 0)
    return buildResult(
      [],
      recitedWords.map((word) => word.original),
    );
  if (n === 0) return buildResult(allMissing, []);

  // مصفوفة التشابه بين كل كلمة متوقعة وكل كلمة منطوقة
  const similarity: number[][] = Array.from({ length: m }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      wordSimilarity(expectedWords[i].normalized, recitedWords[j].normalized),
    ),
  );

  // محاذاة تسلسلية تُعظّم عدد المطابقات، مع تفضيل الفجوة على الاستبدال الخاطئ
  const score: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  const move: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = 1; i <= m; i += 1) {
    score[i][0] = 0;
    move[i][0] = 1; // تخطّي كلمة متوقعة
  }
  for (let j = 1; j <= n; j += 1) {
    score[0][j] = 0;
    move[0][j] = 2; // كلمة منطوقة زائدة
  }

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const isMatch = similarity[i - 1][j - 1] >= RECITATION_MATCH_THRESHOLD;
      const diagonal = score[i - 1][j - 1] + (isMatch ? 1 : -1);
      const up = score[i - 1][j];
      const left = score[i][j - 1];

      let best = up;
      let chosen = 1;
      if (left > best) {
        best = left;
        chosen = 2;
      }
      if (isMatch && diagonal >= best) {
        best = diagonal;
        chosen = 0;
      }
      score[i][j] = best;
      move[i][j] = chosen;
    }
  }

  type Op =
    | { kind: 'match'; i: number; j: number }
    | { kind: 'missing'; i: number }
    | { kind: 'extra'; j: number };

  const ops: Op[] = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i === 0) {
      ops.push({ kind: 'extra', j: j - 1 });
      j -= 1;
    } else if (j === 0) {
      ops.push({ kind: 'missing', i: i - 1 });
      i -= 1;
    } else if (move[i][j] === 0) {
      ops.push({ kind: 'match', i: i - 1, j: j - 1 });
      i -= 1;
      j -= 1;
    } else if (move[i][j] === 1) {
      ops.push({ kind: 'missing', i: i - 1 });
      i -= 1;
    } else {
      ops.push({ kind: 'extra', j: j - 1 });
      j -= 1;
    }
  }
  ops.reverse();

  const results: RecitationWordResult[] = expectedWords.map<RecitationWordResult>((word) => ({
    status: 'missing',
    expectedWord: word.original,
    recitedWord: null,
    similarity: 0,
  }));
  const extras: string[] = [];

  let cursor = 0;
  while (cursor < ops.length) {
    const op = ops[cursor];
    if (op.kind === 'match') {
      const value = similarity[op.i][op.j];
      results[op.i] = {
        status: value >= RECITATION_CORRECT_THRESHOLD ? 'correct' : 'close',
        expectedWord: expectedWords[op.i].original,
        recitedWord: recitedWords[op.j].original,
        similarity: value,
      };
      cursor += 1;
      continue;
    }

    // مجموعة من الكلمات غير المطابقة: نقرن المتوقع بالنطق إن كانا متشابهين
    const missingIndexes: number[] = [];
    const extraIndexes: number[] = [];
    while (cursor < ops.length && ops[cursor].kind !== 'match') {
      const unmatched = ops[cursor];
      if (unmatched.kind === 'missing') missingIndexes.push(unmatched.i);
      else if (unmatched.kind === 'extra') extraIndexes.push(unmatched.j);
      cursor += 1;
    }

    const pairedRecited = new Set<number>();
    const limit = Math.min(missingIndexes.length, extraIndexes.length);
    for (let p = 0; p < limit; p += 1) {
      const expectedIndex = missingIndexes[p];
      const recitedIndex = extraIndexes[p];
      const value = similarity[expectedIndex][recitedIndex];
      if (value >= RECITATION_LOOSE_THRESHOLD) {
        results[expectedIndex] = {
          status: 'wrong',
          expectedWord: expectedWords[expectedIndex].original,
          recitedWord: recitedWords[recitedIndex].original,
          similarity: value,
        };
        pairedRecited.add(recitedIndex);
      }
    }
    for (const recitedIndex of extraIndexes) {
      if (!pairedRecited.has(recitedIndex)) extras.push(recitedWords[recitedIndex].original);
    }
  }

  return buildResult(results, extras);
}

// ────────────────────────────────────────────────────────────
// الكشف التدريجي للآيات أثناء التسميع
// ────────────────────────────────────────────────────────────

/** أقل تشابه لاعتبار كلمة منطوقة مطابقة لكلمة الآية. */
const AYAH_COVERAGE_MATCH_THRESHOLD = 0.6;
/** نسبة كلمات الآية المطلوب مطابقتها لاعتبارها مُسمَّعة. */
const AYAH_COVERAGE_RATIO = 0.8;
/** أقصى عدد كلمات يُتجاوزها بحثًا عن الكلمة المتوقعة قبل اعتبارها مفقودة. */
const AYAH_COVERAGE_MAX_GAP = 5;

/**
 * يَعُدّ النصوص المتتابعة من البداية التي غطّاها النص المُتعرَّف عليه،
 * مع مراعاة الترتيب والتشابه الصوتي. تُستخدم لكشف الآيات تدريجيًا في
 * «المقطع المخفي» أثناء التسميع دون تدخّل يدوي.
 */
export function countCoveredAyahs(ayahTexts: string[], recitedText: string): number {
  const recitedWords = extractWords(recitedText).map((word) => word.normalized);
  if (recitedWords.length === 0) return 0;

  let cursor = 0;
  let covered = 0;

  for (const ayahText of ayahTexts) {
    const expectedWords = extractWords(ayahText).map((word) => word.normalized);
    if (expectedWords.length === 0) continue;

    let matched = 0;
    let searchFrom = cursor;
    for (const expected of expectedWords) {
      // نبحث ضمن نافذة محدودة حتى لا تُطابَق كلمة متأخّرة قبل أوانها.
      const windowEnd = Math.min(recitedWords.length, searchFrom + AYAH_COVERAGE_MAX_GAP);
      let foundIndex = -1;
      for (let index = searchFrom; index < windowEnd; index += 1) {
        if (wordSimilarity(expected, recitedWords[index]) >= AYAH_COVERAGE_MATCH_THRESHOLD) {
          foundIndex = index;
          break;
        }
      }
      if (foundIndex === -1) break;
      matched += 1;
      searchFrom = foundIndex + 1;
    }

    // لا نكشف الآية التالية قبل إتمام معظم كلمات الحالية.
    if (matched / expectedWords.length < AYAH_COVERAGE_RATIO) break;
    covered += 1;
    cursor = searchFrom;
  }

  return covered;
}

/**
 * Formats seconds into MM:SS
 */
export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Formats numbers into Arabic Eastern digits if desired (١، ٢، ٣...)
 */
export function toArabicDigits(num: number | string): string {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return num.toString().replace(/\d/g, (d) => arabicDigits[parseInt(d, 10)]);
}
