import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { getAllQuranAyahs, getAyahPageNumber, getSurahWithAyahs } from './quranData';

/**
 * The Hafs text ships as a generated, committed asset (`public/quran/hafs.json`).
 * The tests read that same file, so an accidental change to the asset fails here
 * instead of silently reaching the app.
 */
const here = dirname(fileURLToPath(import.meta.url));
const hafsAsset: unknown = JSON.parse(
  readFileSync(join(here, '..', '..', 'public', 'quran', 'hafs.json'), 'utf8'),
);

describe('bundled Hafs text', () => {
  beforeAll(() => {
    vi.stubGlobal('fetch', async () => ({ ok: true, json: async () => hafsAsset }));
  });

  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('loads a complete surah from the local asset', async () => {
    const surah = await getSurahWithAyahs(67);

    expect(surah.number).toBe(67);
    expect(surah.ayahs).toHaveLength(30);
    expect(surah.ayahs[0].numberInSurah).toBe(1);
    expect(surah.ayahs[29].numberInSurah).toBe(30);
    expect(surah.ayahs[0].page).toBe(562);
    // The bundled tafsir is merged onto the local text for the preloaded surahs.
    expect(surah.ayahs[0].tafsir).toBeTruthy();
  });

  it('returns the whole Quran from the local asset', async () => {
    const ayahs = await getAllQuranAyahs();

    expect(ayahs).toHaveLength(6236);
    expect(ayahs[0]).toMatchObject({
      surahNumber: 1,
      surahName: 'الفاتحة',
      numberInSurah: 1,
    });
  });

  it('reads Madani page numbers without the network', async () => {
    await expect(getAyahPageNumber(1, 1)).resolves.toBe(1);
    await expect(getAyahPageNumber(2, 255)).resolves.toBe(42);
  });
});
