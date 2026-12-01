/**
 * Builds the Hafs (`حفص عن عاصم`) Quran text asset from the public alquran.cloud
 * API (`quran-uthmani` edition, i.e. the Uthmani script with the Kufi/Hafs
 * numbering the app already uses).
 *
 * Usage:
 *   node scripts/build-hafs-data.mjs            # download (cached) and build
 *   node scripts/build-hafs-data.mjs --offline  # use .cache/quran-hafs only
 *
 * Outputs:
 *   public/quran/hafs.json   text, verse count, per-ayah page and juz
 *
 * The generated file is committed: the app must not depend on the network for
 * its Quran text. Only the text, the Madani page number and the juz number are
 * kept — the tafsir and the "simple" transliteration editions are not used by
 * the app and would only bloat the bundle.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const cacheDir = join(root, '.cache', 'quran-hafs');
const outDir = join(root, 'public', 'quran');

const SOURCE_URL = 'https://api.alquran.cloud/v1/quran/quran-uthmani';
const CACHE_FILE = 'alquran-cloud-quran-uthmani.json';
const EXPECTED_AYAHS = 6236;

const offline = process.argv.includes('--offline');

async function loadRaw() {
  const cached = join(cacheDir, CACHE_FILE);
  if (existsSync(cached)) {
    return readFile(cached);
  }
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
  const raw = await loadRaw();
  const payload = JSON.parse(raw.toString('utf8'));

  if (!payload?.data || !Array.isArray(payload.data.surahs)) {
    throw new Error('unexpected alquran.cloud response: missing data.surahs');
  }
  if (payload.data.surahs.length !== 114) {
    throw new Error(`expected 114 surahs, got ${payload.data.surahs.length}`);
  }

  const textHash = createHash('sha256');
  let total = 0;

  const surahs = payload.data.surahs.map((surah) => {
    const { number, ayahs } = surah;
    if (!Number.isInteger(number) || number < 1 || number > 114) {
      throw new Error(`invalid surah number ${number}`);
    }
    if (!Array.isArray(ayahs) || ayahs.length === 0) {
      throw new Error(`surah ${number}: no ayahs`);
    }

    const texts = [];
    const pages = [];
    const juz = [];

    ayahs.forEach((ayah, index) => {
      if (ayah.numberInSurah !== index + 1) {
        throw new Error(`surah ${number}: ayah ${index + 1} has numberInSurah ${ayah.numberInSurah}`);
      }
      if (typeof ayah.text !== 'string' || ayah.text.trim() === '') {
        throw new Error(`surah ${number}:${index + 1} is empty`);
      }
      if (!Number.isInteger(ayah.page) || ayah.page < 1 || ayah.page > 604) {
        throw new Error(`surah ${number}:${index + 1} has invalid page ${ayah.page}`);
      }
      if (!Number.isInteger(ayah.juz) || ayah.juz < 1 || ayah.juz > 30) {
        throw new Error(`surah ${number}:${index + 1} has invalid juz ${ayah.juz}`);
      }
      texts.push(ayah.text.replace(/^\uFEFF/, ''));
      pages.push(ayah.page);
      juz.push(ayah.juz);
      textHash.update(`${number}:${index + 1}\u0000${ayah.text.replace(/^\uFEFF/, '')}\n`);
    });

    total += ayahs.length;
    return { number, ayahCount: ayahs.length, ayahs: texts, pages, juz };
  });

  if (total !== EXPECTED_AYAHS) {
    throw new Error(`expected ${EXPECTED_AYAHS} ayahs, built ${total}`);
  }

  const out = {
    riwaya: 'hafs',
    nameAr: 'حفص عن عاصم',
    totalAyahs: total,
    provenance: {
      source: 'alquran.cloud',
      sourceUrl: SOURCE_URL,
      edition: 'quran-uthmani',
      license: 'Tanzil / KFGQPC Uthmani text distributed by alquran.cloud',
      textSha256: textHash.digest('hex'),
    },
    surahs,
  };

  await mkdir(outDir, { recursive: true });
  const json = JSON.stringify(out);
  await writeFile(join(outDir, 'hafs.json'), json);

  console.log(
    [
      '',
      `surahs: ${surahs.length}`,
      `ayahs: ${total}`,
      `text sha256: ${out.provenance.textSha256.slice(0, 12)}…`,
      `hafs.json: ${(json.length / 1024 / 1024).toFixed(2)} MiB`,
    ].join('\n'),
  );
}

main().catch((error) => {
  console.error('\n✗ build-hafs-data:', error.message);
  process.exit(1);
});
