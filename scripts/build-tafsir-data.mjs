/**
 * Builds the التفسير الميسر (`Tafsir Al-Muyassar`) asset from the public
 * alquran.cloud API (`ar.muyassar` edition), the same source the Hafs text
 * asset is built from.
 *
 * Usage:
 *   node scripts/build-tafsir-data.mjs            # download (cached) and build
 *   node scripts/build-tafsir-data.mjs --offline  # use .cache/quran-tafsir only
 *
 * Outputs:
 *   public/quran/tafsir.json   tafsir text for every ayah of the 114 surahs
 *
 * The generated file is committed: the app must not depend on the network for
 * its tafsir. Entry numbering follows the Hafs (Kufi) numbering, so the tafsir
 * is looked up by `surah:ayah`.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');
const cacheDir = join(root, '.cache', 'quran-tafsir');
const outDir = join(root, 'public', 'quran');

const SOURCE_URL = 'https://api.alquran.cloud/v1/quran/ar.muyassar';
const CACHE_FILE = 'alquran-cloud-ar-muyassar.json';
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

    ayahs.forEach((ayah, index) => {
      if (ayah.numberInSurah !== index + 1) {
        throw new Error(`surah ${number}: ayah ${index + 1} has numberInSurah ${ayah.numberInSurah}`);
      }
      if (typeof ayah.text !== 'string' || ayah.text.trim() === '') {
        throw new Error(`surah ${number}:${index + 1} has empty tafsir`);
      }
      const text = ayah.text.replace(/^\uFEFF/, '').trim();
      texts.push(text);
      textHash.update(`${number}:${index + 1}\u0000${text}\n`);
    });

    total += ayahs.length;
    return { number, ayahCount: ayahs.length, ayahs: texts };
  });

  if (total !== EXPECTED_AYAHS) {
    throw new Error(`expected ${EXPECTED_AYAHS} ayahs, built ${total}`);
  }

  const out = {
    riwaya: 'hafs',
    edition: 'ar.muyassar',
    nameAr: 'التفسير الميسر',
    totalAyahs: total,
    provenance: {
      source: 'alquran.cloud',
      sourceUrl: SOURCE_URL,
      edition: 'ar.muyassar',
      license: 'Tafsir Al-Muyassar (مجمع الملك فهد) distributed by alquran.cloud',
      textSha256: textHash.digest('hex'),
    },
    surahs,
  };

  await mkdir(outDir, { recursive: true });
  const json = JSON.stringify(out);
  await writeFile(join(outDir, 'tafsir.json'), json);

  console.log(
    [
      '',
      `surahs: ${surahs.length}`,
      `ayahs: ${total}`,
      `text sha256: ${out.provenance.textSha256.slice(0, 12)}…`,
      `tafsir.json: ${(json.length / 1024 / 1024).toFixed(2)} MiB`,
    ].join('\n'),
  );
}

main().catch((error) => {
  console.error('\n✗ build-tafsir-data:', error.message);
  process.exit(1);
});
