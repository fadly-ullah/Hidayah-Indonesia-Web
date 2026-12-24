import React, { useEffect, useMemo } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Article } from '../types';
import { articleDate, parseArticle, readingMinutes } from '../lib/artikel';
import { articleShortPath } from '../../shared/artikel.js';
import { ShareButtons } from './ShareButtons';

interface ArticlePageProps {
  article: Article | undefined;
  status: 'loading' | 'ready' | 'error';
  onBack: () => void;
}

const SAFE_LINK = /^(https?:\/\/|mailto:|tel:)/i;

/** **tebal**, *miring*, dan [teks](https://alamat). HTML mentah tidak pernah dijalankan. */
function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\([^)\s]+\)|\n)/g).map((part, index) => {
    if (part === '\n') return <br key={index} />;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(part)) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link && SAFE_LINK.test(link[2])) {
      return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer">{link[1]}</a>;
    }
    return part;
  });
}

export const ArticlePage: React.FC<ArticlePageProps> = ({ article, status, onBack }) => {
  const blocks = useMemo(() => article ? parseArticle(article.content, article.title) : [], [article]);

  useEffect(() => {
    if (!article) return;
    const previous = document.title;
    document.title = `${article.title} | Hidayah Indonesia`;
    return () => { document.title = previous.startsWith(article.title) ? 'Hidayah Indonesia' : previous; };
  }, [article]);

  const back = (
    <button type="button" onClick={onBack}
      className="inline-flex items-center gap-2 py-2 text-sm font-semibold text-slate-600 hover:text-[#0B192C]">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Semua artikel
    </button>
  );

  if (!article) {
    return (
      <section className="min-h-[60vh] bg-white px-5 py-12">
        <div className="mx-auto max-w-[42rem]" role="status">
          {back}
          <p className="mt-8 text-lg text-slate-700">
            {status === 'loading' ? 'Memuat artikel...'
              : status === 'error' ? 'Artikel belum bisa dimuat. Periksa koneksi, lalu muat ulang halaman ini.'
              : 'Artikel ini tidak ditemukan. Mungkin sudah dihapus atau belum diterbitkan.'}
          </p>
        </div>
      </section>
    );
  }

  const date = articleDate(article);
  const url = `${window.location.origin}${articleShortPath(article)}`;

  return (
    <article className="bg-white pb-20 pt-6 text-slate-900 sm:pt-10">
      <div className="mx-auto max-w-[42rem] px-5">
        {back}
        <header className="mt-6">
          <p className="text-sm font-semibold text-blue-700">{article.category}</p>
          <h1 className="article-title mt-3">{article.title}</h1>
          {article.summary && <p className="article-lead mt-5">{article.summary}</p>}
          <p className="mt-6 text-sm text-slate-600">
            {[article.author, date, `${readingMinutes(article.content)} menit baca`].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-5"><ShareButtons url={url} title={article.title} /></div>
        </header>
      </div>

      {article.imageUrl && (
        <div className="mx-auto mt-9 max-w-[56rem] sm:px-5">
          <img src={article.imageUrl} alt={article.title} className="h-auto w-full sm:rounded-xl" />
        </div>
      )}

      <div className="article-body mx-auto mt-10 max-w-[42rem] px-5">
        {blocks.map((block, index) => {
          switch (block.kind) {
            case 'heading': return <h2 key={index}>{inline(block.text)}</h2>;
            case 'arabic': return <p key={index} className="article-arabic" lang="ar" dir="rtl">{block.text}</p>;
            case 'quote': return <blockquote key={index}>{inline(block.text)}</blockquote>;
            case 'closing': return <p key={index} className="article-closing">{inline(block.text)}</p>;
            case 'list': {
              const items = block.items.map((item, i) => <li key={i}>{inline(item)}</li>);
              return block.ordered ? <ol key={index} start={block.start}>{items}</ol> : <ul key={index}>{items}</ul>;
            }
            default: return <p key={index}>{inline(block.text)}</p>;
          }
        })}
      </div>

      <footer className="mx-auto mt-14 max-w-[42rem] px-5">
        <div className="border-t border-slate-200 pt-7">
          <p className="mb-4 font-semibold text-[#0B192C]">Bagikan artikel ini</p>
          <ShareButtons url={url} title={article.title} />
        </div>
      </footer>
    </article>
  );
};
