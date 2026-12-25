import React from 'react';
import { motion } from 'motion/react';
import { FileText, ArrowLeft } from '@phosphor-icons/react';

export default function TermsOfService({ onBack }: { onBack: () => void }) {
  return (
    <div className="min-h-screen bg-[var(--bg-primary)] p-6 md:p-12 pb-20">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl mx-auto bg-[var(--bg-secondary)] ios-card p-8 md:p-12 shadow-xl border border-[var(--separator)]"
      >
        <div
          onClick={onBack}
          role="button"
          className="flex items-center gap-2 text-[var(--label-secondary)] hover:text-[var(--label-primary)] mb-8 font-bold text-sm transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Back to App
        </div>

        <div className="flex items-center gap-4 mb-8">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center"
            style={{
              background: 'color-mix(in srgb, var(--accent) 12%, transparent)',
              color: 'var(--accent)',
            }}
          >
            <FileText className="w-6 h-6" strokeWidth={1.5} />
          </div>
          <h1 className="font-serif text-[36px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
            Terms of Service
          </h1>
        </div>

        <div className="prose max-w-none space-y-6 text-[var(--label-secondary)] leading-relaxed font-medium">
          <p className="text-[var(--label-primary)] font-bold">Last Updated: December 25, 2026</p>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or using CreatorOS (transitioning to the name Bravlo), you agree to be
              bound by these Terms of Service and all applicable laws and regulations. If you do not
              agree with any of these terms, do not access or use the service.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              2. YouTube API Services
            </h2>
            <p>
              CreatorOS uses YouTube API Services to display read-only channel and video analytics
              when you connect your YouTube account. By connecting your YouTube channel or using
              YouTube-connected features in CreatorOS, you also agree to be bound by the{' '}
              <a
                href="https://www.youtube.com/t/terms"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--accent)] font-bold underline"
              >
                YouTube Terms of Service
              </a>
              .
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              3. User Accounts and Fair Use
            </h2>
            <p>
              You are responsible for maintaining the security of your account and for all
              activities that occur under your account. To protect service availability during beta,
              AI generation features are subject to per-user rate limits and daily usage quotas.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              4. AI-Generated Content
            </h2>
            <p>
              CreatorOS provides tools for planning, writing, and rendering content using artificial
              intelligence. You retain ownership of the scripts, projects, and content you create,
              while acknowledging that AI-generated outputs may resemble outputs generated for other
              users and should be reviewed for accuracy before publication.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              5. Prohibited Uses
            </h2>
            <p>
              You may not use CreatorOS for any unlawful or unauthorized purpose, to abuse or
              circumvent rate limits or security controls, or to generate content that is unlawful,
              abusive, or infringes the rights of others.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              6. Beta Access and Future Pricing
            </h2>
            <p>
              CreatorOS is currently offered in free early-access beta ($0) with no payment
              processing or recurring subscription charges active today. If paid plans are
              introduced in the future, you will receive clear advance notice and will never be
              charged unless you explicitly opt in to a paid subscription.
            </p>
          </section>

          <section className="space-y-4">
            <h2 className="font-serif text-[24px] font-semibold tracking-[-0.015em] text-[var(--label-primary)]">
              7. Termination and Contact
            </h2>
            <p>
              We reserve the right to suspend or terminate access to the service for conduct that
              violates these Terms of Service or threatens platform security. Questions regarding
              these Terms can be sent to{' '}
              <a
                href="mailto:danengelsman@gmail.com?subject=CreatorOS%20Terms%20Question"
                className="text-[var(--accent)] font-bold underline"
              >
                danengelsman@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  );
}
