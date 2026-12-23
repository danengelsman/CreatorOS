import React, { useState } from 'react';
import {
  Lightning as Zap,
  Palette,
  PenNib as PenTool,
  Compass,
  Chat as MessageSquare,
  CaretRight as ChevronRight,
  CaretDown,
  MagnifyingGlass as Search,
  Sparkle as Sparkles,
  Layout,
  Plus,
} from '@phosphor-icons/react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from '@tanstack/react-router';

import { db, serverTimestamp, handleFirestoreError, OperationType } from '../firebase';
import { collection, addDoc } from 'firebase/firestore';
import { getFriendlyError } from '../lib/friendlyError';
import { filterHelpContent } from '../lib/helpSearch';
import { HELP_CENTER_FAQS, HELP_CENTER_SECTIONS } from './landing/helpCenterData';

const APP_VERSION = '1.2.0';

// The section list comes from the shared help data (helpCenterData.ts) —
// the same data the public Help Center renders — so the two cannot
// drift apart. Only the icons are local to the app.
const SECTION_ICONS = {
  'getting-started': Zap,
  branding: Palette,
  'studio-workflow': PenTool,
  'scene-planner': Layout,
  'retention-lab': Zap,
  'video-studio': Compass,
  'first-dollar': Sparkles,
} as const;

const HELP_SECTIONS = HELP_CENTER_SECTIONS.map((section) => ({
  ...section,
  icon: SECTION_ICONS[section.id],
}));

// The FAQs also come from the shared help data. FAQ #4 is the one
// deliberate exception: the shared answer is written for the public
// page (it says where tickets live and publishes the support email),
// so in-app it is swapped for the answer that points at the ticket
// form at the bottom of this page.
const FAQS = HELP_CENTER_FAQS.map((faq) =>
  faq.id === 'faq-4'
    ? {
        ...faq,
        answer:
          'Use the Account Support section at the bottom of this page to submit a new support ticket.',
      }
    : faq,
);

export default function Support({ user }: { user: any }) {
  const [expandedFaq, setExpandedFaq] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSupportForm, setShowSupportForm] = useState(false);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // The search box filters the documentation list and the FAQs with the
  // same behavior as the public Help Center (src/lib/helpSearch.ts).
  const visibleSections = filterHelpContent(
    HELP_SECTIONS,
    searchQuery,
    (section) => `${section.title} ${section.description}`,
  );
  const visibleFaqs = filterHelpContent(
    FAQS,
    searchQuery,
    (faq) => `${faq.question} ${faq.answer}`,
  );
  const noSearchResults =
    searchQuery.trim().length > 0 && visibleSections.length === 0 && visibleFaqs.length === 0;

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await addDoc(collection(db, 'support_tickets'), {
        userId: user.uid,
        subject,
        message,
        status: 'open',
        userData: {
          displayName: user.displayName,
          email: user.email,
          photoURL: user.photoURL,
        },
        createdAt: serverTimestamp(),
      });
      setIsSuccess(true);
      setTimeout(() => {
        setIsSuccess(false);
        setShowSupportForm(false);
      }, 2000);
    } catch (error: any) {
      setErrorMsg(getFriendlyError(error));
      try {
        handleFirestoreError(error, OperationType.WRITE, 'support_tickets');
      } catch (e) {
        // We already captured the message
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex items-center justify-between px-1 pt-4">
        <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
          Help Center
        </h1>
        <span className="px-2.5 py-1 rounded-full bg-[var(--bg-tertiary)] border border-[var(--separator)] text-[12px] font-bold text-[var(--label-secondary)] font-mono">
          v{APP_VERSION}
        </span>
      </div>

      {/* Search Bar */}
      <section className="bg-[var(--bg-tertiary)] ios-card p-3 flex items-center gap-3">
        <Search size={18} strokeWidth={1.5} className="text-[var(--label-tertiary)] ml-1" />
        <input
          type="text"
          placeholder="Search documentation"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 bg-transparent outline-none text-[17px] placeholder:text-[var(--label-tertiary)]"
        />
      </section>

      {noSearchResults && (
        <section className="bg-[var(--bg-tertiary)] ios-card p-4">
          <p className="text-center text-[15px] leading-relaxed text-[var(--label-secondary)]">
            No documentation or questions match &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
        </section>
      )}

      {/* Help Sections Inset Grouped List */}
      {visibleSections.length > 0 && (
        <section>
          <span className="ios-label">Documentation</span>
          <div className="bg-[var(--bg-tertiary)] ios-card overflow-hidden divide-y divide-[var(--separator)]">
            {visibleSections.map((section) => (
              <Link
                key={section.id}
                to="/help/$topic"
                params={{ topic: section.id }}
                className="p-4 flex items-center justify-between ios-card-clickable transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center"
                    style={{
                      background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
                      color: 'var(--accent)',
                    }}
                  >
                    <section.icon size={22} strokeWidth={1.5} />
                  </div>
                  <div className="flex flex-col">
                    <span className="font-semibold text-[17px]">{section.title}</span>
                    <span className="text-[13px] text-[var(--label-secondary)]">
                      {section.description}
                    </span>
                  </div>
                </div>
                <ChevronRight
                  size={18}
                  strokeWidth={1.5}
                  className="text-[var(--label-tertiary)]"
                />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* FAQ Section */}
      {visibleFaqs.length > 0 && (
        <section className="pt-4">
          <span className="ios-label">Frequently Asked Questions</span>
          <div className="bg-[var(--bg-tertiary)] ios-card overflow-hidden divide-y divide-[var(--separator)]">
            {visibleFaqs.map((faq) => (
              <div key={faq.id} className="flex flex-col">
                <div
                  onClick={() => setExpandedFaq(expandedFaq === faq.id ? null : faq.id)}
                  className="p-4 flex items-center justify-between cursor-pointer active:bg-[var(--separator)] transition-colors"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <span className="font-semibold text-[17px] pr-4">{faq.question}</span>
                  <motion.div
                    animate={{ rotate: expandedFaq === faq.id ? 180 : 0 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    className="flex-shrink-0"
                  >
                    <CaretDown
                      size={18}
                      strokeWidth={1.5}
                      className="text-[var(--label-tertiary)]"
                    />
                  </motion.div>
                </div>
                <AnimatePresence initial={false}>
                  {expandedFaq === faq.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="p-4 pt-0 text-[15px] leading-relaxed text-[var(--label-secondary)]">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Contact Section */}
      <section className="pt-4">
        <span className="ios-label">Account Support</span>
        <div className="bg-[var(--bg-tertiary)] ios-card overflow-hidden">
          <div
            onClick={() => setShowSupportForm(true)}
            className="p-4 flex items-center justify-between ios-card-clickable transition-colors"
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{
                  background: 'color-mix(in srgb, var(--system-orange) 12%, transparent)',
                  color: 'var(--system-orange)',
                }}
              >
                <MessageSquare size={22} strokeWidth={1.5} />
              </div>
              <span className="font-semibold text-[17px]">Contact Architect Support</span>
            </div>
            <Plus size={18} strokeWidth={1.5} className="text-[var(--accent)]" />
          </div>
        </div>
      </section>

      {/* Support Modal */}
      <AnimatePresence>
        {showSupportForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="w-full max-w-lg bg-[var(--bg-secondary)] rounded-t-[32px] overflow-hidden"
            >
              <div className="px-6 py-4 flex items-center justify-between border-b border-[var(--separator)]">
                <a
                  onClick={() => setShowSupportForm(false)}
                  className="text-[17px] text-[var(--accent)] cursor-pointer"
                >
                  Cancel
                </a>
                <span className="text-[17px] font-bold">New Ticket</span>
                <button
                  onClick={handleSubmitTicket}
                  disabled={!subject || !message || isSubmitting}
                  className="text-[17px] font-bold text-[var(--accent)] disabled:opacity-30"
                >
                  Send
                </button>
              </div>

              <div className="p-4 space-y-4 pb-12">
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject"
                  className="ios-input"
                />
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe your issue..."
                  className="ios-input h-48 py-4 resize-none"
                />

                {isSuccess && (
                  <div className="text-center py-4 text-[var(--system-green)] font-bold animate-fade-up">
                    Ticket Submitted Successfully
                  </div>
                )}
                {errorMsg && (
                  <div className="text-center py-2 text-[var(--system-red)] font-semibold animate-fade-up text-[14px]">
                    {errorMsg}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
