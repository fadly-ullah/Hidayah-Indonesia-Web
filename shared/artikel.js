/**
 * Aturan alamat artikel. Dipakai bersama oleh halaman React (src/) dan
 * fungsi server Vercel (api/) supaya keduanya selalu menghasilkan alamat yang sama.
 */

/** @param {string} text */
export function slugify(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’‘`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** @param {string} id */
const kodeArtikel = (id) => String(id || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(-8);

/**
 * Contoh: memahami-hidayah-dari-keyakinan-d4ba95b5
 * Kode di belakang berasal dari id CMS, jadi link lama tetap terbuka walaupun judul diedit.
 * @param {{id: string, title: string}} article
 */
export function articleSlug(article) {
  return [slugify(article.title), kodeArtikel(article.id)].filter(Boolean).join('-');
}

/**
 * Link pendek untuk dibagikan, contoh: /a/d4ba95b5
 * @param {{id: string}} article
 */
export function articleShortPath(article) {
  return `/a/${kodeArtikel(article.id)}`;
}

/**
 * @template {{id: string, title: string}} T
 * @param {T[]} articles
 * @param {string} slug
 * @returns {T | undefined}
 */
export function findArticleBySlug(articles, slug) {
  const kode = String(slug || '').toLowerCase().split('-').pop();
  if (!kode) return undefined;
  return articles.find((article) => kodeArtikel(article.id) === kode);
}
