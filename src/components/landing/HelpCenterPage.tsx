import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CaretDown, Info, MagnifyingGlass } from '@phosphor-icons/react';
import BrandIcon from '../BrandIcon';
import {
  HELP_CENTER_ARTICLES,
  HELP_CENTER_FAQS,
  HELP_CENTER_SECTIONS,
  helpArticlePlainText,
  type HelpArticleBlock,
} from './helpCenterData';
import { filterHelpContent } from '../../lib/helpSearch';

interface HelpCenterPageProps {
  navigate: (path: string) => void;
}

// Renders the **bold** and *italic* markers used in the article text
// stored in helpCenterData.ts.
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

function ArticleBody({ blocks }: { blocks: HelpArticleBlock[] }) {
  return (
    <div className="space-y-4 pt-2">
      {blocks.map((block, i) => {
        switch (block.type) {
          case 'paragraph':
            return (
              <p
                key={i}
                className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed"
              >
                {renderRichText(block.text)}
              </p>
            );
          case 'heading':
            return (
              <h4 key={i} className="text-[16px] font-bold tracking-tight pt-2">
                {renderRichText(block.text)}
              </h4>
            );
          case 'list':
            return block.ordered ? (
              <ol
                key={i}
                className="list-decimal list-inside space-y-2 text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed"
              >
                {block.items.map((item, j) => (
                  <li key={j}>{renderRichText(item)}</li>
                ))}
              </ol>
            ) : (
              <ul
                key={i}
                className="list-disc list-inside space-y-2 text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed"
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
                className="bg-[var(--accent)]/10 border border-[var(--accent)]/20 p-4 rounded-xl flex items-start gap-3"
              >
                <Info
                  size={20}
                  className="text-[var(--accent)] mt-0.5 flex-shrink-0"
                  weight="fill"
                />
                <p className="text-[13px] text-[var(--label-secondary)] font-medium leading-relaxed">
                  {renderRichText(block.text)}
                </p>
              </div>
            );
          case 'callout':
            return (
              <div
                key={i}
                className="bg-[var(--bg-secondary)] p-5 rounded-2xl border border-[var(--separator)]"
              >
                <h5 className="font-bold text-[15px] mb-2">{renderRichText(block.title)}</h5>
                <p className="text-[13px] text-[var(--label-secondary)] font-medium leading-relaxed">
                  {renderRichText(block.text)}
                </p>
              </div>
            );
          case 'cards':
            return (
              <div key={i} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {block.cards.map((card, j) => (
                  <div
                    key={j}
                    className="p-4 rounded-xl border border-[var(--separator)] bg-[var(--bg-secondary)]"
                  >
                    <h5 className="font-bold text-[14px]">{card.title}</h5>
                    <p className="text-[13px] text-[var(--label-secondary)] font-medium leading-relaxed mt-1">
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
                className="border border-dashed border-[var(--system-orange)]/50 bg-[var(--system-orange)]/5 p-5 rounded-2xl"
              >
                <span className="inline-block rounded-full border border-[var(--system-orange)]/40 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--system-orange)]">
                  Coming soon
                </span>
                <h5 className="font-bold text-[15px] mt-3 mb-2">{renderRichText(block.title)}</h5>
                <p className="text-[13px] text-[var(--label-secondary)] font-medium leading-relaxed">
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

// The public version of the in-app Help Center. It presents the same
// real documentation topics and frequently asked questions the signed-in
// Help page shows (src/components/HelpCenter.tsx), in plain beginner
// language, with no user data — and the full article for each topic now
// reads right here. Both pages render the single shared source in
// helpCenterData.ts, so the wording is identical; the only deliberate
// difference is FAQ #4's answer (see that file). The one part of the in-app page that is not
// here is the support ticket form — it needs a signed-in account, so the
// Contact Support section below says where to find it instead of copying
// it. Sign-in actions live in that section and in the start CTA at the
// bottom.
export default function HelpCenterPage({ navigate }: HelpCenterPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [openArticle, setOpenArticle] = useState<string | null>(null);

  const visibleSections = filterHelpContent(HELP_CENTER_SECTIONS, searchQuery, (section) => {
    const article = HELP_CENTER_ARTICLES[section.id];
    return `${section.title} ${section.description} ${article ? helpArticlePlainText(article) : ''}`;
  });
  const visibleFaqs = filterHelpContent(
    HELP_CENTER_FAQS,
    searchQuery,
    (faq) => `${faq.question} ${faq.answer}`,
  );
  const isSearching = searchQuery.trim().length > 0;
  const noResults = isSearching && visibleSections.length === 0 && visibleFaqs.length === 0;

  return (
    <div className="bg-[var(--bg-primary)] text-[var(--label-primary)] font-sans selection:bg-[var(--accent)] selection:text-[var(--brand-on-accent)] overflow-x-hidden min-h-screen">
      {/* Minimal top bar — the logo and the way back are the only actions */}
      <nav className="px-6 h-16 flex items-center border-b border-[var(--separator)]">
        <div className="max-w-5xl mx-auto w-full flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
            <div className="p-1.5 bg-[var(--accent)]/10 rounded-lg text-[var(--accent)]">
              <BrandIcon size={20} strokeWidth={2} />
            </div>
            <span className="font-bold text-[20px] tracking-tight">CreatorOS</span>
          </div>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1.5 text-[14px] font-semibold text-[var(--label-secondary)] hover:text-[var(--accent)] transition-colors"
          >
            <ArrowLeft size={16} weight="bold" /> Back to home
          </button>
        </div>
      </nav>

      <main className="px-6">
        {/* Headline + plain intro */}
        <header className="max-w-3xl mx-auto pt-16 pb-12 text-center space-y-5">
          <span className="inline-block px-3 py-1 bg-[var(--accent)]/10 text-[var(--accent)] text-xs font-bold rounded-full uppercase tracking-widest">
            Help Center
          </span>
          <h1 className="font-serif text-[34px] sm:text-[46px] font-extrabold tracking-[-0.03em] leading-[1.12]">
            How everything in CreatorOS works, in plain words.
          </h1>
          <p className="text-[16px] sm:text-[18px] text-[var(--label-secondary)] font-medium leading-relaxed">
            New creators ask the same first questions, so the answers live here — no account needed.
            These are the same help topics and questions you will find inside the app after you sign
            in.
          </p>
        </header>

        {/* Search — filters the topics, articles, and questions below */}
        <section className="max-w-3xl mx-auto pb-12">
          <div className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-full px-5 h-14 flex items-center gap-3">
            <MagnifyingGlass
              size={20}
              className="text-[var(--label-tertiary)] flex-shrink-0"
              strokeWidth={1.5}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search help topics and questions"
              aria-label="Search help topics and questions"
              className="flex-1 bg-transparent outline-none text-[16px] font-medium placeholder:text-[var(--label-tertiary)]"
            />
          </div>
        </section>

        {noResults && (
          <section className="max-w-3xl mx-auto pb-16">
            <div className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[22px] p-6 text-center">
              <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                No help topics or questions match &ldquo;{searchQuery.trim()}&rdquo;. Try a shorter
                or different word — or check the Contact Support section below.
              </p>
            </div>
          </section>
        )}

        {/* Documentation sections — the real in-app list, articles included */}
        {visibleSections.length > 0 && (
          <section className="max-w-3xl mx-auto pb-16">
            <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-3">
              What you can learn
            </h2>
            <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed mb-8">
              Tap a topic to read its full article right here.
            </p>
            <div className="space-y-4">
              {visibleSections.map((section) => {
                const article = HELP_CENTER_ARTICLES[section.id];
                const isOpen = openArticle === section.id;
                return (
                  <div
                    key={section.id}
                    className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[22px] p-6"
                  >
                    <button
                      onClick={() => setOpenArticle(isOpen ? null : section.id)}
                      aria-expanded={isOpen}
                      className="w-full flex items-start justify-between gap-4 text-left"
                    >
                      <span className="space-y-2">
                        <span className="block text-[16px] font-bold tracking-tight">
                          {section.title}
                        </span>
                        <span className="block text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                          {section.description}
                        </span>
                      </span>
                      <CaretDown
                        size={20}
                        strokeWidth={1.5}
                        className="text-[var(--label-tertiary)] flex-shrink-0 mt-1 transition-transform"
                        style={{ transform: isOpen ? 'rotate(180deg)' : undefined }}
                      />
                    </button>
                    {isOpen && article && <ArticleBody blocks={article.blocks} />}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Frequently asked questions — the real in-app list */}
        {visibleFaqs.length > 0 && (
          <section className="max-w-3xl mx-auto pb-16">
            <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-8">
              Questions beginners ask
            </h2>
            <div className="space-y-4">
              {visibleFaqs.map((faq) => (
                <div
                  key={faq.id}
                  className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[22px] p-6 space-y-2"
                >
                  <h3 className="text-[16px] font-bold tracking-tight">{faq.question}</h3>
                  <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Contact Support — where tickets live (the form itself is in-app) */}
        <section className="max-w-3xl mx-auto pb-16">
          <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-8">
            Contact Support
          </h2>
          <div className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[22px] p-6 space-y-4">
            <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
              Still stuck? Questions are answered through support tickets inside the app. Sign in,
              open the Help Center there, and use the Account Support section at the bottom of that
              page to send a ticket. Tickets are tied to your account.
            </p>
            <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
              Want a reply you can read? Replies are sent by email today — write to{' '}
              <a
                href="mailto:danengelsman@gmail.com"
                className="font-semibold text-[var(--label-primary)] underline"
              >
                danengelsman@gmail.com
              </a>
              .
            </p>
            <button
              onClick={() => navigate('/login')}
              className="ios-button ios-button-filled h-11 px-7 text-[14px] font-semibold inline-flex items-center gap-2"
            >
              Sign in to contact support <ArrowRight size={15} weight="bold" />
            </button>
          </div>
        </section>

        {/* The closing call to action, at the bottom */}
        <section className="max-w-3xl mx-auto pb-24">
          <div className="text-center bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[28px] p-10 space-y-5">
            <h2 className="font-serif text-[26px] sm:text-[30px] font-extrabold tracking-tight">
              Ready when you are.
            </h2>
            <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed max-w-md mx-auto">
              CreatorOS is free during early access. Create your account and the full Help Center —
              articles and support tickets included — is waiting inside.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                onClick={() => navigate('/login')}
                className="ios-button ios-button-filled h-11 px-7 text-[14px] font-semibold flex items-center gap-2"
              >
                Start free — get the full Help Center <ArrowRight size={15} weight="bold" />
              </button>
              <button
                onClick={() => navigate('/')}
                className="flex items-center gap-1.5 h-11 px-5 text-[14px] font-semibold text-[var(--label-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                <ArrowLeft size={15} weight="bold" /> Back to home
              </button>
            </div>
          </div>
          <p className="text-center text-[12px] text-[var(--label-tertiary)] font-semibold mt-10">
            © 2026 CreatorOS. All rights reserved.
          </p>
        </section>
      </main>
    </div>
  );
}
