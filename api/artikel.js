/**
 * /artikel/<slug>
 * Mengirim halaman website seperti biasa, tetapi judul, ringkasan, dan gambar artikel
 * sudah tertulis di HTML. WhatsApp, Facebook, X, dan Telegram tidak menjalankan
 * JavaScript, jadi pratinjau link hanya muncul kalau datanya ada di sini.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ambilArtikel } from './_cms.js';
import { articleSlug } from '../shared/artikel.js';

const SITE = 'https://www.hidayahindonesia.id';

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const ringkas = (text, max = 200) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
};

/** Hanya domain sendiri yang boleh dipakai sebagai asal link dan gambar. */
function asalSitus(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (/^[a-z0-9-]+\.vercel\.app$/.test(host)) return `https://${host}`;
  return SITE;
}

async function bacaTemplate(origin) {
  try {
    return await readFile(path.join(process.cwd(), 'dist', 'index.html'), 'utf8');
  } catch {
    const response = await fetch(`${origin}/index.html`, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`index.html HTTP ${response.status}`);
    return response.text();
  }
}

export function pasangMeta(html, article, origin) {
  const slug = articleSlug(article);
  const url = `${SITE}/artikel/${slug}`;
  const versi = encodeURIComponent(String(article.updatedAt || article.createdAt || '1').replace(/\D/g, '') || '1');
  const image = `${origin}/gambar-artikel/${slug}.jpg?v=${versi}`;
  const title = escapeHtml(ringkas(article.title, 120));
  const description = escapeHtml(ringkas(article.summary || article.content));
  const meta = `
    <title>${title} | Hidayah Indonesia</title>
    <meta name="description" content="${description}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="Hidayah Indonesia" />
    <meta property="og:locale" content="id_ID" />
    <meta property="og:url" content="${url}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:image" content="${image}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="${title}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${image}" />
  `;
  const bersih = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]*|twitter:[^"]*)"[^>]*>\s*/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, '');
  // Fungsi dipakai sebagai pengganti supaya tanda $ di judul tidak ditafsirkan.
  return bersih.replace(/<\/head>/i, () => `${meta}</head>`);
}

export default async function handler(req, res) {
  const slug = String(req.query?.slug || '');
  const origin = asalSitus(req);
  let html;
  try {
    html = await bacaTemplate(origin);
  } catch (error) {
    console.error('Template halaman tidak terbaca:', error);
    res.statusCode = 302;
    res.setHeader('Location', '/#articles-activities');
    return res.end();
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  try {
    const article = await ambilArtikel(slug);
    if (article) {
      res.statusCode = 200;
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, stale-while-revalidate=600');
      return res.end(pasangMeta(html, article, origin));
    }
    res.statusCode = 404;
    res.setHeader('X-Robots-Tag', 'noindex');
  } catch (error) {
    // CMS sedang gagal: halaman tetap dibuka, React akan mencoba memuat ulang datanya.
    console.error('Artikel tidak terbaca:', error);
    res.statusCode = 200;
  }
  res.setHeader('Cache-Control', 'no-store');
  return res.end(html);
}
