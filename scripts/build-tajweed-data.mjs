/**
 * Builds the أحكام التجويد (tajweed colouring) asset from the public
 * alquran.cloud API (`quran-tajweed` edition), which ships the Uthmani text
 * annotated with tajweed-rule markup of the form `[code[text]`.
 *
 * Usage:
 *   node scripts/build-tajweed-data.mjs            # download (cached) and build
 *   node scripts/build-tajweed-data.mjs --offline  # use .cache/quran-tajweed only
 *
 * Outputs:
 *   public/quran/tajweed.json   per-ayah tajweed colour runs for the 114 surahs
 *
 * The tajweed edition is a *different orthography* of the same Hafs reading
 * (Dar Al-Maarifah): it writes a tatweel before the superscript alef, spells
 * ءَا as أَ, drops a silent ا/ي/ه in some words, and uses a plain sukun where
 * the Uthmani text has U+06DF. The annotated text therefore cannot simply be
 * concatenated and compared with `public/quran/hafs.json`. Instead the two
 * texts are aligned character by character (longest common subsequence over
 * canonical character keys) and each *hafs* character inherits the rule of the
 * tajweed character it aligns to. Colours are ultimately emitted as run-length
 * codes over the committed hafs text, and the build fails loudly if the runs do
 * not reconstruct that text exactly, so a colouring bug can never ship quietly.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const cacheDir = join(root, '.cache', 'quran-tajweed');
const outDir = join(root, 'public', 'quran');

const SOURCE_URL = 'https://api.alquran.cloud/v1/quran/quran-tajweed';
const CACHE_FILE = 'alquran-cloud-quran-tajweed.json';

const offline = process.argv.includes('--offline');

/**
 * The single-letter rule codes used by the alquran.cloud tajweed edition.
 * `code` is what appears in `[code[text]`; colours follow the publisher legend
 * (https://alquran.cloud/tajweed-guide).
 */
const LEGEND = [
  { code: 'h', nameAr: 'همزة الوصل', color: '#AAAAAA' },
  { code: 'l', nameAr: 'لام شمسية', color: '#AAAAAA' },
  { code: 's', nameAr: 'حرف ساكن لا يُنطق', color: '#AAAAAA' },
  { code: 'd', nameAr: 'إدغام متجانسين', color: '#A1A1A1' },
  { code: 'b', nameAr: 'إدغام متقاربين', color: '#A1A1A1' },
  { code: 'n', nameAr: 'مد طبيعي', color: '#537FFF' },
  { code: 'p', nameAr: 'مد عارض للسكون', color: '#4050FF' },
  { code: 'o', nameAr: 'مد واجب (متصل ومنفصل)', color: '#2144C1' },
  { code: 'm', nameAr: 'مد لازم', color: '#000EBC' },
  { code: 'q', nameAr: 'قلقلة', color: '#DD0008' },
  { code: 'f', nameAr: 'إخفاء', color: '#9400A8' },
  { code: 'c', nameAr: 'إخفاء شفوي', color: '#D500B7' },
  { code: 'w', nameAr: 'إدغام شفوي', color: '#58B800' },
  { code: 'i', nameAr: 'إقلاب', color: '#26BFFD' },
  { code: 'a', nameAr: 'إدغام بغنة', color: '#169777' },
  { code: 'u', nameAr: 'إدغام بلا غنة', color: '#169200' },
  { code: 'g', nameAr: 'غنة', color: '#FF7E1E' },
];
const CODE_SET = new Set(LEGEND.map((rule) => rule.code));

const BASMALAH_WORDS = ['بسم', 'الله', 'الرحمن', 'الرحيم'];

/** Canonical letter used for alignment; decorative variants collapse together. */
function alignmentKey(char) {
  switch (char) {
    case '\u0671': // ٱ alef waslah
    case '\u0622': // آ alef with madda
    case '\u0623': // أ alef with hamza above
    case '\u0625': // إ alef with hamza below
    case '\u0621': // ء hamza (ءَا is spelled أَ in the tajweed edition)
      return '\u0627';
    case '\u0629': // ة
      return '\u0647';
    case '\u0649': // ى
    case '\u0626': // ئ
      return '\u064A';
    case '\u0624': // ؤ
      return '\u0648';
    default:
      return char;
  }
}

/**
 * Orthographic noise in the tajweed text that carries no rule and has no
 * counterpart in the Uthmani text: the tatweel added to carry the madd colour,
 * zero-width joiners used before pause marks, and the BOM.
 */
function normalizeTajweedChar(char) {
  if (char === '\u0640' || char === '\u200C' || char === '\u200D' || char === '\uFEFF') return null;
  if (char === '\u0672') return '\u0670'; // alef with wavy hamza → superscript alef
  return char;
}

/** Splits one annotated ayah into `[rule, text]` segments ('' rule = plain). */
function parseSegments(text) {
  const segments = [];
  let buffer = '';
  let rule = '';
  let index = 0;

  while (index < text.length) {
    const char = text[index];
    if (char === '[') {
      const match = /^\[([a-z])(?::(\d+))?\[/.exec(text.slice(index));
      if (match) {
        if (buffer) segments.push([rule, buffer]);
        buffer = '';
        rule = match[1];
        index += match[0].length;
        continue;
      }
    }
    if (char === ']') {
      if (buffer) segments.push([rule, buffer]);
      buffer = '';
      rule = '';
      index += 1;
      continue;
    }
    buffer += char;
    index += 1;
  }
  if (buffer) segments.push([rule, buffer]);
  return segments;
}

/** Flattens an annotated ayah into `{ char, rule }` with the noise removed. */
function flattenTajweed(segments) {
  const chars = [];
  for (const [rule, text] of segments) {
    for (const original of text) {
      const char = normalizeTajweedChar(original);
      if (char === null) continue;
      chars.push({ char, rule: CODE_SET.has(rule) ? rule : '' });
    }
  }
  return chars;
}

function normalizeArabicWord(text) {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E8\u06EA-\u06ED]/g, '')
    .replace(/\u0640/g, '')
    .replace(/\u0671/g, 'ا')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\u0627-\u064A]/g, '');
}

/**
 * Splits the standalone basmalah that the Hafs asset embeds at the head of the
 * first ayah (every surah but Al-Fatihah). Mirrors `removeOpeningBasmalah` and
 * the `ayahDisplayText` guard used by the reader.
 */
function splitBasmalah(hafsText, surahNumber) {
  if (surahNumber === 1) return ['', hafsText];
  const words = [...hafsText.matchAll(/\S+/gu)];
  if (words.length <= BASMALAH_WORDS.length) return ['', hafsText];
  const matches = BASMALAH_WORDS.every(
    (word, index) => normalizeArabicWord(words[index][0]) === word,
  );
  if (!matches) return ['', hafsText];
  const last = words[BASMALAH_WORDS.length - 1];
  const end = (last.index ?? 0) + last[0].length;
  return [hafsText.slice(0, end), hafsText.slice(end).trimStart()];
}

/**
 * Aligns the tajweed characters onto the hafs characters and returns, for each
 * hafs character, the rule it inherits (null when it has no counterpart).
 */
function alignRules(hafsBody, tajweedChars) {
  const keys = [...hafsBody].map(alignmentKey);
  const m = keys.length;
  const n = tajweedChars.length;
  const width = n + 1;

  const dp = new Uint16Array((m + 1) * width);
  for (let i = m - 1; i >= 0; i -= 1) {
    const row = i * width;
    const nextRow = (i + 1) * width;
    const key = keys[i];
    for (let j = n - 1; j >= 0; j -= 1) {
      dp[row + j] =
        key === alignmentKey(tajweedChars[j].char)
          ? dp[nextRow + j + 1] + 1
          : Math.max(dp[nextRow + j], dp[row + j + 1]);
    }
  }

  const rules = new Array(m).fill(null);
  let matched = 0;
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (keys[i] === alignmentKey(tajweedChars[j].char)) {
      rules[i] = tajweedChars[j].rule;
      matched += 1;
      i += 1;
      j += 1;
    } else if (dp[(i + 1) * width + j] >= dp[i * width + j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  // A sound alignment only ever leaves isolated characters unmatched (a silent
  // letter the tajweed edition drops, or a mark it spells differently). A long
  // unmatched stretch would mean the two texts have drifted apart.
  let longestGap = 0;
  let gap = 0;
  for (let index = 0; index < m; index += 1) {
    if (rules[index] === null) {
      gap += 1;
      if (gap > longestGap) longestGap = gap;
    } else {
      gap = 0;
    }
  }

  // Characters with no counterpart inherit from their nearest neighbour.
  let carry = '';
  for (let index = 0; index < m; index += 1) {
    if (rules[index] === null) rules[index] = carry;
    else carry = rules[index];
  }
  carry = '';
  for (let index = m - 1; index >= 0; index -= 1) {
    if (rules[index] === '') rules[index] = carry;
    else carry = rules[index];
  }

  return { rules, matched, tajweedLength: n, longestGap };
}

/**
 * Collapses a per-character rule list into run-length `[code, length]` pairs.
 * Whitespace never carries a colour, so it is always emitted as plain (`''`).
 */
function toRuns(hafsBody, rules) {
  const runs = [];
  const chars = [...hafsBody];
  let index = 0;
  while (index < chars.length) {
    const code = /\s/u.test(chars[index]) ? '' : rules[index];
    let length = 1;
    while (index + length < chars.length) {
      const next = /\s/u.test(chars[index + length]) ? '' : rules[index + length];
      if (next !== code) break;
      length += 1;
    }
    runs.push([code, length]);
    index += length;
  }
  return runs;
}

/**
 * Packs runs into a compact string of `<code><length>` tokens, where plain text
 * uses `.` and lengths are decimal. Rule codes are letters, so a token is
 * unambiguous: read one code character, then the decimal digits that follow.
 * This keeps the asset roughly a third of the size of the equivalent arrays and
 * makes it a single string (cheap to parse) per ayah.
 */
function encodeRuns(runs) {
  let encoded = '';
  for (const [code, length] of runs) encoded += `${code === '' ? '.' : code}${length}`;
  return encoded;
}

/** Inverse of `encodeRuns`, used to prove the packing round-trips. */
function decodeRuns(encoded) {
  const runs = [];
  let index = 0;
  while (index < encoded.length) {
    const code = encoded[index];
    index += 1;
    let digits = '';
    while (index < encoded.length && encoded[index] >= '0' && encoded[index] <= '9') {
      digits += encoded[index];
      index += 1;
    }
    runs.push([code === '.' ? '' : code, Number(digits)]);
  }
  return runs;
}

async function loadHafs() {
  return JSON.parse(await readFile(join(outDir, 'hafs.json'), 'utf8'));
}

async function loadRaw() {
  const cached = join(cacheDir, CACHE_FILE);
  if (existsSync(cached)) return readFile(cached);
  if (offline) {
    throw new Error(`missing cached ${CACHE_FILE}; run without --offline once`);
  }
  const response = await fetch(SOURCE_URL);
  if (!response.ok) throw new Error(`${SOURCE_URL}: HTTP ${response.status}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  await mkdir(cacheDir, { recursive: true });
  await writeFile(cached, buffer);
  return buffer;
}

async function main() {
  const hafs = await loadHafs();
  const payload = JSON.parse((await loadRaw()).toString('utf8'));

  if (!payload?.data || !Array.isArray(payload.data.surahs)) {
    throw new Error('unexpected alquran.cloud response: missing data.surahs');
  }
  if (payload.data.surahs.length !== 114) {
    throw new Error(`expected 114 surahs, got ${payload.data.surahs.length}`);
  }

  const hash = createHash('sha256');
  const surahs = [];
  const usedCodes = new Set();
  const weakAlignments = [];
  let colouredAyahs = 0;
  let runCount = 0;
  let totalAyahs = 0;

  for (let index = 0; index < 114; index += 1) {
    const surahNumber = index + 1;
    const source = payload.data.surahs[index];
    const hafsEntry = hafs.surahs[index];

    if (source.number !== surahNumber || !Array.isArray(source.ayahs)) {
      throw new Error(`surah ${surahNumber}: unexpected tajweed data`);
    }
    if (source.ayahs.length !== hafsEntry.ayahs.length) {
      throw new Error(
        `surah ${surahNumber}: tajweed has ${source.ayahs.length} ayahs, hafs has ${hafsEntry.ayahs.length}`,
      );
    }

    const ayahs = [];

    source.ayahs.forEach((ayah, position) => {
      const ayahNumber = position + 1;
      const fullText = hafsEntry.ayahs[position];
      const [basmalah, body] = splitBasmalah(fullText, surahNumber);
      const tajweedChars = flattenTajweed(parseSegments(ayah.text));
      const { rules, longestGap } = alignRules(body, tajweedChars);

      const bodyLength = [...body].length;
      if (longestGap > 3) {
        weakAlignments.push({ key: `${surahNumber}:${ayahNumber}`, longestGap });
      }

      const runs = toRuns(body, rules);
      const encoded = encodeRuns(runs);
      const roundTrip = decodeRuns(encoded);
      const reconstructed = roundTrip.map(([, length]) => length).reduce((a, b) => a + b, 0);
      if (
        reconstructed !== bodyLength ||
        roundTrip.some(([code, length], index) => code !== runs[index][0] || length !== runs[index][1])
      ) {
        throw new Error(
          `surah ${surahNumber}:${ayahNumber}: packed runs cover ${reconstructed} chars, body has ${bodyLength}`,
        );
      }
      if (basmalah && !fullText.startsWith(basmalah)) {
        throw new Error(`surah ${surahNumber}:${ayahNumber}: basmalah split mismatch`);
      }

      hash.update(`${surahNumber}:${ayahNumber}\u0000${fullText}\n`);
      totalAyahs += 1;

      const hasRules = runs.some(([code]) => code !== '');
      if (hasRules) {
        runs.forEach(([code]) => code && usedCodes.add(code));
        colouredAyahs += 1;
        runCount += runs.length;
        ayahs.push(encoded);
      } else {
        ayahs.push(null);
      }
    });

    surahs.push({ number: surahNumber, ayahCount: source.ayahs.length, ayahs });
  }

  if (totalAyahs !== 6236) {
    throw new Error(`expected 6236 ayahs, built ${totalAyahs}`);
  }
  if (weakAlignments.length > 0) {
    const preview = weakAlignments
      .slice(0, 5)
      .map((w) => `  ${w.key}: longest unmatched run ${w.longestGap}`)
      .join('\n');
    throw new Error(`tajweed alignment drifted in ${weakAlignments.length} ayahs:\n${preview}`);
  }
  const unknown = [...usedCodes].filter((code) => !CODE_SET.has(code));
  if (unknown.length > 0) {
    throw new Error(`unknown tajweed code(s): ${unknown.join(', ')}`);
  }

  const out = {
    riwaya: 'hafs',
    edition: 'quran-tajweed',
    nameAr: 'أحكام التجويد',
    totalAyahs,
    legend: LEGEND,
    provenance: {
      source: 'alquran.cloud',
      sourceUrl: SOURCE_URL,
      edition: 'quran-tajweed',
      license: 'Tajweed Quran (Dar Al-Maarifah) distributed by alquran.cloud',
      textSha256: hash.digest('hex'),
    },
    surahs,
  };

  await mkdir(outDir, { recursive: true });
  const json = JSON.stringify(out);
  await writeFile(join(outDir, 'tajweed.json'), json);

  console.log(
    [
      '',
      `surahs: ${surahs.length}`,
      `coloured ayahs: ${colouredAyahs} / ${totalAyahs}`,
      `runs: ${runCount}`,
      `codes used: ${[...usedCodes].sort().join(' ')}`,
      `text sha256: ${out.provenance.textSha256.slice(0, 12)}…`,
      `tajweed.json: ${(json.length / 1024).toFixed(0)} KiB`,
    ].join('\n'),
  );
}

main().catch((error) => {
  console.error('\n✗ build-tajweed-data:', error.message);
  process.exit(1);
});
