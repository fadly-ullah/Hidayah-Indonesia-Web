import { findArticleBySlug } from '../shared/artikel.js';

const CMS = process.env.CMS_ENDPOINT || 'https://api.hidayahindonesia.id/cms.php';
const LIMIT = 100;

/** Mengembalikan artikel terbit, atau null jika tidak ada. Melempar error jika CMS gagal dibaca. */
export async function ambilArtikel(slug) {
  for (let page = 1; page <= 20; page++) {
    const url = `${CMS}?resource=articles&page=${page}&limit=${LIMIT}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(`CMS HTTP ${response.status}`);
    const result = await response.json();
    if (result?.ok !== true || !Array.isArray(result.data)) throw new Error('Respons CMS tidak valid');
    const article = findArticleBySlug(result.data, slug);
    if (article) return article;
    if (result.data.length < LIMIT) return null;
  }
  return null;
}
