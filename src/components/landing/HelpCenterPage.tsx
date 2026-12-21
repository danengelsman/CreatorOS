import React from 'react';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import BrandIcon from '../BrandIcon';
import { HELP_CENTER_FAQS, HELP_CENTER_SECTIONS } from './helpCenterData';

interface HelpCenterPageProps {
  navigate: (path: string) => void;
}

// The public version of the in-app Help Center. It presents the same
// real documentation sections and frequently asked questions the
// signed-in Help page shows (src/components/HelpCenter.tsx), in plain
// beginner language, with no user data. The one part of the in-app page
// that is not here is the support ticket form — it needs a signed-in
// account, so this page says where to find it instead of copying it.
// The only sign-in action is the single start CTA at the bottom.
export default function HelpCenterPage({ navigate }: HelpCenterPageProps) {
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

        {/* Documentation sections — the real in-app list */}
        <section className="max-w-3xl mx-auto pb-16">
          <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-8">
            What you can learn
          </h2>
          <div className="space-y-4">
            {HELP_CENTER_SECTIONS.map((section) => (
              <div
                key={section.id}
                className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[22px] p-6 space-y-2"
              >
                <h3 className="text-[16px] font-bold tracking-tight">{section.title}</h3>
                <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                  {section.description}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[14px] text-[var(--label-tertiary)] font-semibold leading-relaxed mt-6">
            The full step-by-step article for each topic opens inside the app, on the Help page — it
            is the first thing to read when a step feels unclear.
          </p>
        </section>

        {/* Frequently asked questions — the real in-app list */}
        <section className="max-w-3xl mx-auto pb-16">
          <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-8">
            Questions beginners ask
          </h2>
          <div className="space-y-4">
            {HELP_CENTER_FAQS.map((faq) => (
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
          <p className="text-[14px] text-[var(--label-tertiary)] font-semibold leading-relaxed mt-6">
            About that last answer: the support ticket form sits at the bottom of the Help page
            inside the app, because a ticket is tied to your account. If you are signed in, that is
            where to send one.
          </p>
        </section>

        {/* The only call to action on the page, at the bottom */}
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
