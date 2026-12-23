import React from 'react';
import { CaretLeft as ChevronLeft, Info } from '@phosphor-icons/react';
import { HELP_CENTER_ARTICLES, type HelpArticleBlock } from './landing/helpCenterData';

const ARTICLE_VERSION = '1.2.0';

// Renders the **bold** and *italic* markers used in the article text
// stored in helpCenterData.ts (same convention as the public page).
function renderRichText(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return <em key={i}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}

// The in-app presentation of the shared article blocks. The article
// content itself lives in helpCenterData.ts — the same data the public
// Help Center renders — so the two can never drift apart. Only the
// styling is local to the app.
function ArticleBody({ blocks }: { blocks: HelpArticleBlock[] }) {
  return (
    <div className="space-y-6">
      {blocks.map((block, i) => {
        switch (block.type) {
          case 'paragraph':
            return (
              <p key={i} className="text-[15px] leading-relaxed text-[var(--label-secondary)]">
                {renderRichText(block.text)}
              </p>
            );
          case 'heading':
            return (
              <h3 key={i} className="font-bold text-[18px] text-[var(--label-primary)] mt-8">
                {renderRichText(block.text)}
              </h3>
            );
          case 'list':
            return block.ordered ? (
              <ol
                key={i}
                className="list-decimal list-inside space-y-3 text-[15px] leading-relaxed text-[var(--label-secondary)]"
              >
                {block.items.map((item, j) => (
                  <li key={j}>{renderRichText(item)}</li>
                ))}
              </ol>
            ) : (
              <ul
                key={i}
                className="list-disc list-inside space-y-3 text-[15px] leading-relaxed text-[var(--label-secondary)]"
              >
                {block.items.map((item, j) => (
                  <li key={j}>{renderRichText(item)}</li>
                ))}
              </ul>
            );
          case 'tip':
            return (
              <div
                key={i}
                className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl flex items-start gap-3 mt-4"
              >
                <Info size={20} className="text-blue-500 mt-0.5 flex-shrink-0" weight="fill" />
                <p className="text-[13px] text-blue-500/90 font-medium leading-relaxed">
                  {renderRichText(block.text)}
                </p>
              </div>
            );
          case 'callout':
            return (
              <div
                key={i}
                className="bg-[var(--bg-tertiary)] p-5 rounded-2xl border border-[var(--separator)] mt-6"
              >
                <h4 className="font-bold text-[15px] text-[var(--label-primary)] mb-2">
                  {renderRichText(block.title)}
                </h4>
                <p className="text-[13px] leading-relaxed text-[var(--label-secondary)]">
                  {renderRichText(block.text)}
                </p>
              </div>
            );
          case 'cards':
            return (
              <div key={i} className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                {block.cards.map((card, j) => (
                  <div
                    key={j}
                    className="p-4 rounded-xl border border-[var(--separator)] bg-[var(--bg-secondary)]"
                  >
                    <h4 className="font-bold text-[14px] text-[var(--label-primary)]">
                      {card.title}
                    </h4>
                    <p className="text-[12px] text-[var(--label-secondary)] mt-1">
                      {renderRichText(card.text)}
                    </p>
                  </div>
                ))}
              </div>
            );
          case 'coming-soon':
            return (
              <div
                key={i}
                className="border border-dashed border-[var(--system-orange)]/50 bg-[var(--system-orange)]/5 p-5 rounded-2xl mt-6"
              >
                <span className="inline-block rounded-full border border-[var(--system-orange)]/40 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--system-orange)]">
                  Coming soon
                </span>
                <h4 className="font-bold text-[15px] text-[var(--label-primary)] mt-3 mb-2">
                  {renderRichText(block.title)}
                </h4>
                <p className="text-[13px] leading-relaxed text-[var(--label-secondary)]">
                  {renderRichText(block.text)}
                </p>
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

export default function HelpArticle({ topic, onBack }: { topic: string; onBack: () => void }) {
  const article = HELP_CENTER_ARTICLES[topic as keyof typeof HELP_CENTER_ARTICLES];

  if (!article) {
    return (
      <div className="space-y-8 pb-20 max-w-4xl mx-auto w-full">
        <div className="pt-4 border-b border-[var(--separator)] pb-6">
          <button
            onClick={onBack}
            className="flex items-center gap-1 text-[15px] font-semibold text-[var(--accent)] hover:opacity-80 transition-opacity mb-6"
          >
            <ChevronLeft size={18} strokeWidth={2} />
            Back to Help Center
          </button>
          <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
            {topic
              .split('-')
              .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
              .join(' ')}
          </h1>
        </div>
        <p className="text-[17px] leading-relaxed text-[var(--label-secondary)]">
          Documentation for this topic is coming soon.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-20 max-w-4xl mx-auto w-full">
      <div className="pt-4 border-b border-[var(--separator)] pb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-[15px] font-semibold text-[var(--accent)] hover:opacity-80 transition-opacity mb-6"
        >
          <ChevronLeft size={18} strokeWidth={2} />
          Back to Help Center
        </button>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
            {article.title}
          </h1>
          <span className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--separator)] text-[11px] font-bold text-[var(--label-tertiary)] uppercase tracking-wider">
            Updated for v{ARTICLE_VERSION}
          </span>
        </div>
      </div>

      <section className="bg-[var(--bg-tertiary)] ios-card p-6 md:p-10 shadow-sm border border-[var(--separator)]/50">
        <ArticleBody blocks={article.blocks} />
      </section>
    </div>
  );
}
