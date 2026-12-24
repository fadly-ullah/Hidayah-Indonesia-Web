/**
 * /gambar-artikel/<slug>.jpg
 * Menyiapkan gambar pratinjau yang seragam: JPEG 1200x630 berukuran kecil.
 * Foto asli tidak dipotong; sisa ruang diisi versi buram dari foto yang sama.
 */
import sharp from 'sharp';
import { ambilArtikel } from './_cms.js';

const W = 1200;
const H = 630;
const MAX_ASLI = 15 * 1024 * 1024;
const MAX_HASIL = 290 * 1024;

export async function buatGambar(input) {
  const asli = await sharp(input, { limitInputPixels: 60_000_000 })
    .rotate().flatten({ background: '#0B192C' })
    .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).toBuffer({ resolveWithObject: true });
  const rasio = asli.info.width / asli.info.height;
  let kanvas;
  if (Math.abs(rasio - W / H) < 0.15) {
    kanvas = sharp(asli.data).resize(W, H, { fit: 'cover' });
  } else {
    const depan = await sharp(asli.data).resize(W, H, { fit: 'inside' }).toBuffer();
    const latar = await sharp(asli.data).resize(W, H, { fit: 'cover' })
      .blur(28).modulate({ brightness: 0.6 }).toBuffer();
    kanvas = sharp(latar).composite([{ input: depan, gravity: 'centre' }]);
  }
  const mentah = await kanvas.png({ compressionLevel: 1 }).toBuffer();
  let hasil;
  for (const quality of [82, 72, 60, 48]) {
    hasil = await sharp(mentah).jpeg({ quality, mozjpeg: true }).toBuffer();
    if (hasil.length <= MAX_HASIL) break;
  }
  return hasil;
}

async function unduh(imageUrl) {
  const url = new URL(imageUrl);
  if (url.protocol !== 'https:') throw new Error('Alamat gambar harus https');
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Gambar HTTP ${response.status}`);
  if (Number(response.headers.get('content-length')) > MAX_ASLI) throw new Error('Gambar terlalu besar');
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > MAX_ASLI) throw new Error('Gambar terlalu besar');
  return data;
}

export default async function handler(req, res) {
  const slug = String(req.query?.slug || '').replace(/\.jpg$/i, '');
  try {
    const article = await ambilArtikel(slug);
    if (!article?.imageUrl) throw new Error('Artikel tidak punya gambar');
    const gambar = await buatGambar(await unduh(article.imageUrl));
    res.statusCode = 200;
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Content-Length', String(gambar.length));
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=2592000');
    return res.end(gambar);
  } catch (error) {
    console.error('Gambar pratinjau memakai cadangan:', error);
    res.statusCode = 302;
    res.setHeader('Location', '/pratinjau-hidayah-indonesia.jpg');
    res.setHeader('Cache-Control', 'no-store');
    return res.end();
  }
}
