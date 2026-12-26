import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import BrandIcon from '../BrandIcon';

/**
 * HeroProductVisual — a stylized, pure JSX/CSS preview of the real app,
 * shown in the landing hero under the CTAs. It is an illustration built
 * from real Bravlo features (Today, Roadmap packaging step, AI Coach,
 * Metrics) — not a screenshot, and it carries no user data.
 *
 * Palette: Copper Glacier brand variables only (copper / apricot /
 * glacier on obsidian / midnight / graphite).
 */
export default function HeroProductVisual() {
  const reduceMotion = useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  // One quiet scroll moment: the frame drifts up a few px and settles its
  // tilt as it crosses the viewport. Disabled for reduced motion.
  const { scrollYProgress } = useScroll({
    target: frameRef,
    offset: ['start end', 'end start'],
  });
  const scrollY = useTransform(scrollYProgress, [0, 1], [14, -14]);
  const scrollRotate = useTransform(scrollYProgress, [0, 1], [1.1, -0.6]);

  return (
    <motion.div
      ref={frameRef}
      initial={{ opacity: 0, y: reduceMotion ? 0 : 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      className="relative max-w-4xl mx-auto mt-16 sm:mt-20 text-left"
      role="img"
      aria-label="Preview of the Bravlo workspace: a roadmap at the packaging step, today's small step, an AI coach note, and a metrics chart."
    >
      {/* Quiet static depth behind the frame — a faint brand tint, no glow orbs */}
      <div
        className="absolute -inset-8 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 65% 60% at 50% 45%, color-mix(in srgb, var(--brand-glacier) 8%, transparent), transparent 75%)',
        }}
      />

      <motion.div
        style={
          reduceMotion
            ? undefined
            : { y: scrollY, rotate: scrollRotate, transformPerspective: 1200 }
        }
        className="relative"
      >
        {/* Laptop frame */}
        <div className="relative rounded-2xl border border-[var(--separator)] bg-[var(--brand-graphite)] shadow-[0_24px_48px_rgba(0,0,0,0.45),0_48px_96px_rgba(0,0,0,0.5)] overflow-hidden">
          {/* Window bar */}
          <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-[var(--separator)] bg-[var(--brand-midnight)]">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--label-tertiary)] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--label-tertiary)] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--label-tertiary)] inline-block" />
            <span className="ml-3 text-[10px] font-medium text-[var(--label-tertiary)]">
              Bravlo — your workspace
            </span>
          </div>

          <div className="flex">
            {/* Sidebar */}
            <div className="w-[27%] shrink-0 bg-[var(--brand-midnight)] border-r border-[var(--separator)] px-3 py-4 hidden min-[480px]:block">
              <div className="flex items-center gap-2 mb-4">
                <span className="p-1 bg-[var(--accent)]/10 rounded-md text-[var(--accent)]">
                  <BrandIcon size={14} strokeWidth={2} />
                </span>
                <span className="font-serif text-[11px] font-bold tracking-[-0.02em] text-[var(--label-primary)]">
                  Bravlo
                </span>
              </div>
              <div className="space-y-1 text-[10.5px] font-medium">
                <div className="px-2 py-1.5 rounded-lg bg-[var(--accent-soft)] text-[var(--label-primary)] font-semibold">
                  Today
                </div>
                <div className="px-2 py-1.5 text-[var(--label-secondary)]">Studio</div>
                <div className="px-2 py-1.5 text-[var(--label-secondary)]">Brand Kit</div>
                <div className="px-2 py-1.5 text-[var(--label-secondary)]">Roadmap</div>
                <div className="px-2 py-1.5 text-[var(--label-secondary)]">Metrics</div>
              </div>
              <div className="mt-5 rounded-xl border border-[var(--brand-glacier)]/30 bg-[var(--brand-glacier)]/10 p-2.5">
                <div className="text-[8.5px] font-bold tracking-[0.12em] text-[var(--brand-glacier)]">
                  AI COACH
                </div>
                <p className="text-[9.5px] leading-relaxed text-[var(--label-secondary)] mt-1">
                  Package the title before you script — your hook is strong.
                </p>
              </div>
            </div>

            {/* Main panel */}
            <div className="flex-1 px-4 sm:px-6 py-4 sm:py-5 bg-[var(--brand-obsidian)]">
              <div className="text-[8.5px] sm:text-[9.5px] font-bold tracking-[0.14em] text-[var(--brand-glacier)]">
                FROM FIRST POST TO FIRST DOLLAR
              </div>
              <div className="font-serif text-[17px] sm:text-[21px] font-bold tracking-tight text-[var(--label-primary)] mt-1">
                Your next video, planned.
              </div>

              {/* Roadmap progress — step 4 of 8, Packaging current */}
              <div className="flex items-center gap-1 mt-4" aria-hidden="true">
                <span className="flex-1 h-[5px] rounded-full bg-[var(--brand-apricot)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--brand-apricot)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--brand-apricot)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--brand-glacier)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--bg-tertiary)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--bg-tertiary)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--bg-tertiary)]" />
                <span className="flex-1 h-[5px] rounded-full bg-[var(--bg-tertiary)]" />
              </div>
              <div className="flex items-center justify-between mt-1.5 text-[9px] sm:text-[10px] text-[var(--label-secondary)]">
                <span>Step 4 of 8 · Packaging</span>
                <span className="font-bold text-[var(--brand-apricot)]">On track</span>
              </div>

              {/* Today's small step */}
              <div className="mt-4 rounded-xl border border-[var(--separator)] bg-[var(--brand-midnight)] p-3.5 sm:p-4">
                <div className="text-[8.5px] font-bold tracking-[0.12em] text-[var(--brand-apricot)]">
                  TODAY'S SMALL STEP
                </div>
                <div className="text-[12px] sm:text-[13px] font-semibold text-[var(--label-primary)] mt-1">
                  Lock your title &amp; thumbnail before scripting
                </div>
                <p className="text-[10px] sm:text-[11px] text-[var(--label-secondary)] mt-0.5">
                  Packaging first — title, thumbnail, and hook, decided up front.
                </p>
                <span className="inline-block mt-2.5 text-[10px] font-bold bg-[var(--accent)] text-[var(--brand-on-accent)] px-3 py-1.5 rounded-lg">
                  Start step
                </span>
              </div>

              {/* Metrics bars — glacier / copper only */}
              <div className="flex items-end gap-1.5 h-9 mt-4 px-0.5" aria-hidden="true">
                <span
                  className="flex-1 rounded-t bg-[var(--bg-tertiary)]"
                  style={{ height: '35%' }}
                />
                <span
                  className="flex-1 rounded-t bg-[var(--bg-tertiary)]"
                  style={{ height: '50%' }}
                />
                <span
                  className="flex-1 rounded-t bg-[var(--brand-glacier)] opacity-60"
                  style={{ height: '45%' }}
                />
                <span
                  className="flex-1 rounded-t bg-[var(--brand-glacier)] opacity-80"
                  style={{ height: '65%' }}
                />
                <span
                  className="flex-1 rounded-t bg-[var(--brand-glacier)]"
                  style={{ height: '58%' }}
                />
                <span
                  className="flex-1 rounded-t bg-[var(--brand-apricot)]"
                  style={{ height: '82%' }}
                />
                <span
                  className="flex-1 rounded-t bg-[var(--brand-apricot)]"
                  style={{ height: '100%' }}
                />
              </div>
              <div className="text-[9px] sm:text-[10px] text-[var(--label-tertiary)] mt-1.5">
                Watch time — last 7 videos
              </div>
            </div>
          </div>
        </div>

        {/* Phone frame — overlaps the laptop's lower-right corner (sm+ only) */}
        <div
          className="absolute -right-3 sm:-right-6 -bottom-8 w-[124px] sm:w-[136px] rounded-[20px] border border-[var(--separator)] bg-[var(--brand-graphite)] shadow-[0_24px_48px_rgba(0,0,0,0.6)] p-3 hidden sm:block"
          aria-hidden="true"
        >
          <div className="text-[8px] font-bold tracking-[0.12em] text-[var(--brand-glacier)]">
            TODAY
          </div>
          <div className="text-[10.5px] font-semibold leading-snug text-[var(--label-primary)] mt-1">
            Record a 20-second intro
          </div>
          <div className="h-1 rounded-full bg-[var(--bg-tertiary)] mt-2.5">
            <div className="h-1 w-[62%] rounded-full bg-[var(--brand-apricot)]" />
          </div>
          <div className="text-[8.5px] text-[var(--label-secondary)] mt-1.5">
            Day 12 · daily challenge
          </div>
          <span className="block text-center text-[9.5px] font-bold bg-[var(--accent)] text-[var(--brand-on-accent)] py-1.5 rounded-lg mt-2.5">
            Start
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}
