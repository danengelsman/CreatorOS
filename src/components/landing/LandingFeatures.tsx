import React from 'react';
import { motion } from 'motion/react';
import {
  Palette,
  Sparkle,
  Clock,
  Globe,
  TrendUp as TrendingUp,
  ChatCircleText,
  CaretRight as ChevronRight,
} from '@phosphor-icons/react';

interface LandingFeaturesProps {
  onSignIn: () => void;
  navigate?: (path: string) => void;
}

export default function LandingFeatures({ navigate }: LandingFeaturesProps) {
  return (
    <section
      id="features"
      className="pt-[140px] pb-[100px] px-6 relative border-b border-[var(--separator)]"
    >
      <div className="max-w-7xl mx-auto relative z-10">
        <div className="text-center max-w-3xl mx-auto mb-20 space-y-4">
          <span className="inline-block px-3 py-1 bg-[var(--brand-glacier)]/10 text-[var(--brand-glacier)] text-xs font-bold rounded-full uppercase tracking-widest">
            Everything You Need
          </span>
          <h2 className="font-serif text-[38px] sm:text-[54px] md:text-[64px] font-extrabold tracking-[-0.03em] leading-[1.1] text-[var(--label-primary)]">
            Built to make video creation simple.
          </h2>
          <p className="text-[16px] sm:text-[18px] text-[var(--label-secondary)] font-medium leading-relaxed">
            No more messy notes, confusing spreadsheets, or lost ideas. We bring your channel style,
            video drafts, and daily schedule into one simple, clean space.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {/* Feature 1: Identity Architect */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ios-card bg-[var(--bg-tertiary)] p-8 flex flex-col justify-between border border-[var(--separator)] group"
          >
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-glacier)]/10 text-[var(--brand-glacier)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <Palette size={24} weight="duotone" />
              </div>
              {/* UI snippet: a generated palette + type pairing */}
              <div
                aria-hidden="true"
                className="rounded-xl border border-[var(--separator)]/70 bg-[var(--bg-secondary)]/60 p-3.5"
              >
                <div className="flex gap-1.5">
                  <span className="flex-1 h-7 rounded-md bg-[var(--brand-copper)]" />
                  <span className="flex-1 h-7 rounded-md bg-[var(--brand-apricot)]" />
                  <span className="flex-1 h-7 rounded-md bg-[var(--brand-glacier)]" />
                  <span className="flex-1 h-7 rounded-md bg-[var(--brand-porcelain)] border border-[var(--separator)]" />
                  <span className="flex-1 h-7 rounded-md bg-[var(--brand-obsidian)]" />
                </div>
                <div className="flex items-baseline gap-2.5 mt-3">
                  <span className="font-serif text-[19px] font-bold leading-none">Aa</span>
                  <span className="text-[11px] font-semibold">Serif headlines</span>
                  <span className="text-[11px] text-[var(--label-secondary)]">
                    · Clean sans body
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight">Design Assistant</h3>
                <p className="text-[15px] text-[var(--label-secondary)] leading-relaxed font-medium">
                  Our design assistant guides you through three simple questions. Instantly get a
                  beautiful color palette, matching fonts, a unique style description, and ideas for
                  video intros.
                </p>
              </div>
            </div>
            <div
              className="pt-6 border-t border-[var(--separator)]/60 mt-6 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer hover:underline"
              onClick={() => navigate?.('/design-assistant')}
            >
              Learn how it works <ChevronRight size={12} weight="bold" />
            </div>
          </motion.div>

          {/* Feature 2: Studio Workflow & Script Scoring */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ios-card bg-[var(--bg-tertiary)] p-8 flex flex-col justify-between border border-[var(--separator)] group"
          >
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-apricot)]/10 text-[var(--brand-apricot)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <Sparkle size={24} weight="duotone" />
              </div>
              {/* UI snippet: a draft with hook feedback */}
              <div
                aria-hidden="true"
                className="rounded-xl border border-[var(--separator)]/70 bg-[var(--bg-secondary)]/60 p-3.5"
              >
                <div className="h-2 w-3/5 rounded-full bg-[var(--label-secondary)]/50" />
                <div className="h-2 w-full rounded-full bg-[var(--label-tertiary)]/40 mt-2.5" />
                <div className="h-2 w-11/12 rounded-full bg-[var(--label-tertiary)]/40 mt-2" />
                <div className="h-2 w-2/3 rounded-full bg-[var(--label-tertiary)]/40 mt-2" />
                <div className="flex gap-1.5 mt-3">
                  <span className="text-[9.5px] font-bold px-2 py-1 rounded-md bg-[var(--brand-glacier)]/15 text-[var(--brand-glacier)]">
                    Hook · Strong
                  </span>
                  <span className="text-[9.5px] font-bold px-2 py-1 rounded-md bg-[var(--brand-apricot)]/15 text-[var(--brand-apricot)]">
                    ≈ 6 min read
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight">Video Writer & Intro Builder</h3>
                <p className="text-[15px] text-[var(--label-secondary)] leading-relaxed font-medium">
                  Draft your videos in a clean, distraction-free space. Get helpful writing
                  checklists, video length estimators, and feedback to ensure your intros are highly
                  engaging.
                </p>
              </div>
            </div>
            <div
              className="pt-6 border-t border-[var(--separator)]/60 mt-6 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer hover:underline"
              onClick={() => navigate?.('/video-writer')}
            >
              View writing features <ChevronRight size={12} weight="bold" />
            </div>
          </motion.div>

          {/* Feature 3: Habit Tracking & 30-Day challenge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ios-card bg-[var(--bg-tertiary)] p-8 flex flex-col justify-between border border-[var(--separator)] group"
          >
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-copper)]/10 text-[var(--brand-apricot)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <Clock size={24} weight="duotone" />
              </div>
              {/* UI snippet: this week's habit dots */}
              <div
                aria-hidden="true"
                className="rounded-xl border border-[var(--separator)]/70 bg-[var(--bg-secondary)]/60 p-3.5"
              >
                <div className="flex justify-between">
                  {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                    <span key={i} className="flex flex-col items-center gap-1.5">
                      <span
                        className={
                          i < 5
                            ? 'w-5 h-5 rounded-full bg-[var(--brand-apricot)]'
                            : 'w-5 h-5 rounded-full border-2 border-[var(--separator)]'
                        }
                      />
                      <span className="text-[8.5px] font-bold text-[var(--label-tertiary)]">
                        {day}
                      </span>
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex-1 h-1.5 rounded-full bg-[var(--bg-tertiary)]">
                    <div className="h-1.5 w-[40%] rounded-full bg-[var(--brand-copper)]" />
                  </div>
                  <span className="text-[9.5px] font-bold text-[var(--label-secondary)]">
                    Day 12 of 30
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight">30-Day Writing Habit</h3>
                <p className="text-[15px] text-[var(--label-secondary)] leading-relaxed font-medium">
                  Never run out of ideas with our friendly 30-day plan. Form consistent writing
                  habits, track your daily progress, and stay motivated as you build your library of
                  video drafts.
                </p>
              </div>
            </div>
            <div
              className="pt-6 border-t border-[var(--separator)]/60 mt-6 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer hover:underline"
              onClick={() => navigate?.('/writing-habit')}
            >
              Explore the challenge <ChevronRight size={12} weight="bold" />
            </div>
          </motion.div>

          {/* Feature 4: Centralized Creator Hub */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ios-card bg-[var(--bg-tertiary)] p-8 flex flex-col justify-between border border-[var(--separator)] group"
          >
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-glacier)]/10 text-[var(--brand-glacier)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <Globe size={24} weight="duotone" />
              </div>
              {/* UI snippet: a week on the publishing calendar */}
              <div
                aria-hidden="true"
                className="rounded-xl border border-[var(--separator)]/70 bg-[var(--bg-secondary)]/60 p-3.5"
              >
                <div className="grid grid-cols-7 gap-1.5">
                  {Array.from({ length: 14 }).map((_, i) => (
                    <span
                      key={i}
                      className={
                        i === 2
                          ? 'h-6 rounded-md bg-[var(--brand-apricot)]/30 border border-[var(--brand-apricot)]/50'
                          : i === 5
                            ? 'h-6 rounded-md bg-[var(--brand-glacier)]/25 border border-[var(--brand-glacier)]/50'
                            : i === 10
                              ? 'h-6 rounded-md bg-[var(--brand-copper)]/25 border border-[var(--brand-copper)]/50'
                              : 'h-6 rounded-md bg-[var(--bg-tertiary)]/60'
                      }
                    />
                  ))}
                </div>
                <div className="flex gap-1.5 mt-3">
                  <span className="text-[9.5px] font-bold px-2 py-1 rounded-md bg-[var(--bg-tertiary)] text-[var(--label-secondary)]">
                    YouTube
                  </span>
                  <span className="text-[9.5px] font-bold px-2 py-1 rounded-md bg-[var(--bg-tertiary)] text-[var(--label-secondary)]">
                    TikTok
                  </span>
                  <span className="text-[9.5px] font-bold px-2 py-1 rounded-md bg-[var(--bg-tertiary)] text-[var(--label-secondary)]">
                    Instagram
                  </span>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight">Video Publishing Calendar</h3>
                <p className="text-[15px] text-[var(--label-secondary)] leading-relaxed font-medium">
                  Ready to share? Plan and organize your publishing schedule across YouTube, TikTok,
                  and Instagram, and keep track of all your upcoming posts in one simple calendar.
                </p>
              </div>
            </div>
            <div
              className="pt-6 border-t border-[var(--separator)]/60 mt-6 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer hover:underline"
              onClick={() => navigate?.('/publishing-calendar')}
            >
              Learn about calendars <ChevronRight size={12} weight="bold" />
            </div>
          </motion.div>

          {/* Feature 5: Real-time Analytics Intelligence */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ios-card bg-[var(--bg-tertiary)] p-8 flex flex-col justify-between border border-[var(--separator)] group"
          >
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-apricot)]/10 text-[var(--brand-apricot)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <TrendingUp size={24} weight="duotone" />
              </div>
              {/* UI snippet: progress bars against a weekly target */}
              <div
                aria-hidden="true"
                className="rounded-xl border border-[var(--separator)]/70 bg-[var(--bg-secondary)]/60 p-3.5"
              >
                <div className="relative">
                  <div className="flex items-end gap-1.5 h-11">
                    <span
                      className="flex-1 rounded-t bg-[var(--bg-tertiary)]"
                      style={{ height: '38%' }}
                    />
                    <span
                      className="flex-1 rounded-t bg-[var(--brand-glacier)]/60"
                      style={{ height: '52%' }}
                    />
                    <span
                      className="flex-1 rounded-t bg-[var(--brand-glacier)]/80"
                      style={{ height: '47%' }}
                    />
                    <span
                      className="flex-1 rounded-t bg-[var(--brand-glacier)]"
                      style={{ height: '68%' }}
                    />
                    <span
                      className="flex-1 rounded-t bg-[var(--brand-apricot)]"
                      style={{ height: '84%' }}
                    />
                    <span
                      className="flex-1 rounded-t bg-[var(--brand-apricot)]"
                      style={{ height: '100%' }}
                    />
                  </div>
                  <div className="absolute left-0 right-0 top-[16%] border-t border-dashed border-[var(--brand-copper)]" />
                </div>
                <div className="text-[9.5px] font-bold text-[var(--label-secondary)] mt-2">
                  Videos written per week · dashed line is your target
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight">Simple Progress Charts</h3>
                <p className="text-[15px] text-[var(--label-secondary)] leading-relaxed font-medium">
                  See your progress over time with easy-to-read charts. Track how many videos you've
                  written, check your average writing quality scores, and stay motivated with clear
                  visual targets.
                </p>
              </div>
            </div>
            <div
              className="pt-6 border-t border-[var(--separator)]/60 mt-6 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer hover:underline"
              onClick={() => navigate?.('/progress-charts')}
            >
              View progress features <ChevronRight size={12} weight="bold" />
            </div>
          </motion.div>

          {/* Feature 6: Interactive Prompt Architect */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-50px' }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="ios-card bg-[var(--bg-tertiary)] p-8 flex flex-col justify-between border border-[var(--separator)] group"
          >
            <div className="space-y-6">
              <div className="w-12 h-12 rounded-2xl bg-[var(--brand-copper)]/10 text-[var(--brand-apricot)] flex items-center justify-center group-hover:scale-110 transition-transform">
                <ChatCircleText size={24} weight="duotone" />
              </div>
              {/* UI snippet: the writing-settings toggles */}
              <div
                aria-hidden="true"
                className="rounded-xl border border-[var(--separator)]/70 bg-[var(--bg-secondary)]/60 p-3.5 space-y-2.5"
              >
                {[
                  { label: 'Video length · Long-form', on: true, hue: 'var(--brand-apricot)' },
                  { label: 'Vocabulary · Plain & simple', on: true, hue: 'var(--brand-glacier)' },
                  { label: 'Tone · Warm coach', on: false, hue: 'var(--brand-apricot)' },
                ].map((row) => (
                  <div key={row.label} className="flex items-center justify-between">
                    <span className="text-[10.5px] font-semibold text-[var(--label-secondary)]">
                      {row.label}
                    </span>
                    <span
                      className={`w-8 h-[18px] rounded-full p-[3px] flex ${row.on ? 'justify-end' : 'justify-start bg-[var(--bg-tertiary)]'}`}
                      style={row.on ? { backgroundColor: row.hue } : undefined}
                    >
                      <span className="w-3 h-3 rounded-full bg-white shadow" />
                    </span>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold tracking-tight">AI Writing Settings</h3>
                <p className="text-[15px] text-[var(--label-secondary)] leading-relaxed font-medium">
                  Customize how the AI assistant helps you write. Easily set your preferred video
                  length, vocabulary style, and tone of voice with simple, friendly switches.
                </p>
              </div>
            </div>
            <div
              className="pt-6 border-t border-[var(--separator)]/60 mt-6 flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer hover:underline"
              onClick={() => navigate?.('/writing-settings')}
            >
              Try writing settings <ChevronRight size={12} weight="bold" />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
