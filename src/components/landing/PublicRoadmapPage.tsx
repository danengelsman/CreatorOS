import React from 'react';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import BrandIcon from '../BrandIcon';
import { ROADMAP_STEPS } from '../RoadmapStepper';

interface PublicRoadmapPageProps {
  navigate: (path: string) => void;
}

// How each step is known to be done, from the real completion rules in
// src/roadmapProgress.ts — steps 1–3 complete from your own journey
// answers, steps 4–7 from evidence the app can see, and step 8 from a
// publish that carried your offer, which the app knows from your own
// checkbox report when you mark that piece published.
const STEP_FINISH: Record<string, string> = {
  direction: 'You finish this step by answering one short question about your direction.',
  person: 'You finish this step by answering one short question about that person.',
  small_offer: 'You finish this step by answering one short question about your idea.',
  brand: 'This step finishes on its own when you save your brand in the Brand Kit.',
  first_content: 'This step finishes on its own when your first project is marked published.',
  audience: 'This step finishes on its own when your second project is marked published.',
  offer: 'You finish this step by saving a short written description of your offer.',
  launch:
    'You finish this step by publishing a piece with your offer in its description and checking the box that says so when you mark it published — that last part is your own report, because the app cannot check YouTube descriptions.',
};

const PHASE_LABEL: Record<string, string> = {
  discover: 'Part 1 — Discover',
  build: 'Part 2 — Build',
  monetize: 'Part 3 — Grow and earn',
};

// The public version of the in-app Roadmap. The signed-in Roadmap page
// tracks one person's real progress; this page shows every visitor the
// same 8 steps (the ROADMAP_STEPS list the app itself uses), explains
// in plain words what each step is and how the app knows it is done,
// and carries no progress, names, or user data. The only sign-in action
// is the single start CTA at the bottom.
export default function PublicRoadmapPage({ navigate }: PublicRoadmapPageProps) {
  const phases = ['discover', 'build', 'monetize'] as const;
  let stepNumber = 0;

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
            Public Roadmap
          </span>
          <h1 className="font-serif text-[34px] sm:text-[46px] font-extrabold tracking-[-0.03em] leading-[1.12]">
            From your first post to your first dollar — here is the whole path.
          </h1>
          <p className="text-[16px] sm:text-[18px] text-[var(--label-secondary)] font-medium leading-relaxed">
            Starting a YouTube channel can feel like guesswork. CreatorOS breaks the journey into
            eight small steps, in order, and checks each one off from what you actually do inside
            the app — not from what you say you did. This page shows the same roadmap you will see
            when you sign in.
          </p>
        </header>

        {/* The 8 steps, grouped by the app's own phases */}
        {phases.map((phase) => (
          <section key={phase} className="max-w-3xl mx-auto pb-14">
            <h2 className="font-serif text-[24px] sm:text-[28px] font-extrabold tracking-tight mb-7">
              {PHASE_LABEL[phase]}
            </h2>
            <ol className="space-y-6">
              {ROADMAP_STEPS.filter((step) => step.phase === phase).map((step) => {
                stepNumber += 1;
                const n = stepNumber;
                return (
                  <li key={step.id} className="flex gap-4.5">
                    <span className="shrink-0 w-9 h-9 rounded-2xl bg-[var(--accent)] text-[var(--brand-on-accent)] text-[15px] font-bold flex items-center justify-center">
                      {n}
                    </span>
                    <div className="space-y-1 pt-1">
                      <h3 className="text-[17px] font-bold tracking-tight">{step.title}</h3>
                      <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                        {step.description}
                      </p>
                      <p className="text-[14px] text-[var(--label-tertiary)] font-semibold leading-relaxed">
                        {STEP_FINISH[step.id]}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}

        {/* How checking off works */}
        <section className="max-w-3xl mx-auto pb-20">
          <div className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)] rounded-[28px] p-7 sm:p-9 space-y-4">
            <h2 className="font-serif text-[24px] sm:text-[28px] font-extrabold tracking-tight">
              How the checkmarks work
            </h2>
            <p className="text-[15px] sm:text-[16px] text-[var(--label-secondary)] font-medium leading-relaxed">
              The first three steps finish when you answer their short questions — your answers are
              the plan. After that, the app watches for real evidence: saving a brand finishes step
              4, publishing your first piece finishes step 5, and publishing a second piece finishes
              step 6 on its own. Writing down your offer finishes step 7, and publishing a piece
              that carries it finishes step 8. Your step is always the first one that is not
              finished yet, so you never have to wonder what to do next.
            </p>
          </div>
        </section>

        {/* The only call to action on the page, at the bottom */}
        <section className="max-w-3xl mx-auto pb-24">
          <div className="text-center bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[28px] p-10 space-y-5">
            <h2 className="font-serif text-[26px] sm:text-[30px] font-extrabold tracking-tight">
              Ready when you are.
            </h2>
            <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed max-w-md mx-auto">
              CreatorOS is free during early access. Create your account and step one is waiting for
              you inside.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                onClick={() => navigate('/login')}
                className="ios-button ios-button-filled h-11 px-7 text-[14px] font-semibold flex items-center gap-2"
              >
                Start free — begin step one <ArrowRight size={15} weight="bold" />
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
