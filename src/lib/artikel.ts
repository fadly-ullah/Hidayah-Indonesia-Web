import type { Article } from '../types';

export type Block =
  | { kind: 'heading' | 'paragraph' | 'arabic' | 'quote' | 'closing'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] };

const normal = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const isArabic = (text: string) => {
  const letters = text.match(/\p{L}/gu) || [];
  const arabic = text.match(/\p{Script=Arabic}/gu) || [];
  return arabic.length > 0 && arabic.length >= letters.length * 0.6;
};

/** Baris pendek tanpa tanda akhir kalimat dianggap subjudul. */
const looksLikeHeading = (text: string) =>
  text.length <= 80 && /^[\p{Lu}\p{N}]/u.test(text) && !/[.,:;!…"”)]$/.test(text) && !/\s[—–]\s/.test(text);

/**
 * Mengubah teks biasa dari CMS menjadi blok artikel.
 * Penanda opsional: "## " subjudul, "- " atau "1. " daftar, "> " kutipan.
 */
export function parseArticle(content: string, title = ''): Block[] {
  const chunks: string[] = [];
  for (const raw of String(content || '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    let buffer: string[] = [];
    const flush = () => { if (buffer.length) chunks.push(buffer.join('\n')); buffer = []; };
    for (const line of raw.split('\n').map((item) => item.trim()).filter(Boolean)) {
      const marker = line.match(/^(#{1,4}\s|[-*•]\s|\d{1,2}[.)]\s|>\s?)/)?.[0][0];
      const type = !marker ? 'p' : marker === '#' ? 'h' : marker === '>' ? 'q' : /\d/.test(marker) ? 'o' : 'u';
      const last = buffer.length ? buffer[buffer.length - 1] : '';
      const lastType = !last ? '' : /^#/.test(last) ? 'h' : /^>/.test(last) ? 'q' : /^\d{1,2}[.)]\s/.test(last) ? 'o' : /^[-*•]\s/.test(last) ? 'u' : 'p';
      if (last && (type !== lastType || type === 'h')) flush();
      buffer.push(line);
    }
    flush();
  }

  const blocks: Block[] = [];
  chunks.forEach((chunk, index) => {
    // Judul yang tertempel lagi di awal isi tidak perlu tampil dua kali.
    if (index === 0 && title && normal(chunk.replace(/^#+\s*/, '')) === normal(title)) return;
    const lines = chunk.split('\n');
    if (/^#{1,4}\s/.test(chunk)) {
      blocks.push({ kind: 'heading', text: chunk.replace(/^#+\s*/, '') });
    } else if (/^>/.test(chunk)) {
      blocks.push({ kind: 'quote', text: lines.map((line) => line.replace(/^>\s?/, '')).join('\n') });
    } else if (/^([-*•]|\d{1,2}[.)])\s/.test(chunk)) {
      const ordered = /^\d/.test(chunk);
      const items = lines.map((line) => line.replace(/^([-*•]|\d{1,2}[.)])\s+/, ''));
      const previous = blocks[blocks.length - 1];
      // Butir yang dipisah baris kosong tetap satu daftar.
      if (previous?.kind === 'list' && previous.ordered === ordered) previous.items.push(...items);
      else blocks.push({ kind: 'list', ordered, start: ordered ? parseInt(chunk, 10) : 1, items });
    } else if (isArabic(chunk)) {
      blocks.push({ kind: 'arabic', text: chunk });
    } else if (/^Artinya\s*:/i.test(chunk)) {
      blocks.push({ kind: 'quote', text: chunk });
    } else if (index < chunks.length - 1 && lines.length === 1 && looksLikeHeading(chunk)) {
      blocks.push({ kind: 'heading', text: chunk });
    } else if (index === chunks.length - 1 && chunk.length <= 90) {
      blocks.push({ kind: 'closing', text: chunk });
    } else {
      blocks.push({ kind: 'paragraph', text: chunk });
    }
  });
  return blocks;
}

/** Tanggal dari CMS; jika kosong, pakai tanggal artikel dibuat. */
export function articleDate(article: Article): string {
  if (article.date?.trim()) return article.date.trim();
  const match = article.createdAt?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return '';
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    .toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

export const readingMinutes = (content: string) =>
  Math.max(1, Math.round(String(content || '').split(/\s+/).filter(Boolean).length / 200));
