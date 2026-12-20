import React from 'react';
import { ArrowLeft, ArrowRight, Check, Fire, Palette } from '@phosphor-icons/react';
import BrandIcon from '../BrandIcon';
import type { FeaturePageData } from './featurePageData';

interface FeaturePageProps {
  page: FeaturePageData;
  navigate: (path: string) => void;
}

// Shared shell for the three public feature detail pages. These pages are
// public on purpose: they explain one feature to a logged-out beginner, so
// the only sign-in action on the page is the single start CTA at the very
// bottom. Everything above it is reading, not a login wall.
export default function FeaturePage({ page, navigate }: FeaturePageProps) {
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
            {page.eyebrow}
          </span>
          <h1 className="font-serif text-[34px] sm:text-[46px] font-extrabold tracking-[-0.03em] leading-[1.12]">
            {page.headline}
          </h1>
          <p className="text-[16px] sm:text-[18px] text-[var(--label-secondary)] font-medium leading-relaxed">
            {page.intro}
          </p>
        </header>

        {/* Pure-code recreation of the real screen, with annotations */}
        <section className="max-w-3xl mx-auto pb-16">
          <div className="bg-[var(--bg-tertiary)] rounded-[28px] border border-[var(--separator)] shadow-xl p-6 sm:p-8">
            <div className="flex items-center gap-2 pb-5 border-b border-[var(--separator)]">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#FF5F56] border border-[#E0443E]" />
                <div className="w-3 h-3 rounded-full bg-[#FFBD2E] border border-[#DEA123]" />
                <div className="w-3 h-3 rounded-full bg-[#27C93F] border border-[#1AAB29]" />
              </div>
              <span className="ml-3 text-[13px] font-bold text-[var(--label-secondary)]">
                {page.visualTitle}
              </span>
            </div>
            <div className="pt-6">
              <FeatureVisual path={page.path} />
            </div>
          </div>
          <p className="text-[13px] text-[var(--label-tertiary)] font-medium text-center mt-4">
            {page.visualCaption}
          </p>
          <ol className="mt-8 space-y-3">
            {page.annotations.map((note, i) => (
              <li key={i} className="flex gap-3.5">
                <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--accent)]/12 text-[var(--accent)] text-[12px] font-bold flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                  {note}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* How it works */}
        <section className="max-w-3xl mx-auto pb-16">
          <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-8">
            How it works
          </h2>
          <ol className="space-y-6">
            {page.steps.map((step, i) => (
              <li key={i} className="flex gap-4.5">
                <span className="shrink-0 w-9 h-9 rounded-2xl bg-[var(--accent)] text-[var(--brand-on-accent)] text-[15px] font-bold flex items-center justify-center">
                  {i + 1}
                </span>
                <div className="space-y-1 pt-1">
                  <h3 className="text-[17px] font-bold tracking-tight">{step.title}</h3>
                  <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                    {step.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Worked example + what you get */}
        <section className="max-w-3xl mx-auto pb-16">
          <div className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)] rounded-[28px] p-7 sm:p-9 space-y-4">
            <h2 className="font-serif text-[24px] sm:text-[28px] font-extrabold tracking-tight">
              {page.exampleTitle}
            </h2>
            <p className="text-[15px] sm:text-[16px] text-[var(--label-secondary)] font-medium leading-relaxed">
              {page.exampleBody}
            </p>
          </div>
          <h3 className="text-[18px] font-bold tracking-tight mt-10 mb-5">What you get</h3>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5">
            {page.gets.map((item, i) => (
              <li key={i} className="flex gap-3">
                <span className="shrink-0 w-5.5 h-5.5 rounded-full bg-[var(--brand-glacier)]/15 text-[var(--brand-glacier)] flex items-center justify-center mt-0.5">
                  <Check size={12} weight="bold" />
                </span>
                <span className="text-[15px] font-medium leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Beginner questions */}
        <section className="max-w-3xl mx-auto pb-20">
          <h2 className="font-serif text-[28px] sm:text-[34px] font-extrabold tracking-tight mb-8">
            Questions beginners ask
          </h2>
          <div className="space-y-4">
            {page.faqs.map((faq, i) => (
              <div
                key={i}
                className="bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[22px] p-6 space-y-2"
              >
                <h3 className="text-[16px] font-bold tracking-tight">{faq.q}</h3>
                <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* The only call to action on the page, at the bottom */}
        <section className="max-w-3xl mx-auto pb-24">
          <div className="text-center bg-[var(--bg-tertiary)] border border-[var(--separator)] rounded-[28px] p-10 space-y-5">
            <h2 className="font-serif text-[26px] sm:text-[30px] font-extrabold tracking-tight">
              Ready when you are.
            </h2>
            <p className="text-[15px] text-[var(--label-secondary)] font-medium leading-relaxed max-w-md mx-auto">
              CreatorOS is free during early access. Create your account and this is the first thing
              waiting for you inside.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
              <button
                onClick={() => navigate('/login')}
                className="ios-button ios-button-filled h-11 px-7 text-[14px] font-semibold flex items-center gap-2"
              >
                {page.ctaLabel} <ArrowRight size={15} weight="bold" />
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

// --- Pure-code recreations of the real screens (no images, by design) ---

function FeatureVisual({ path }: { path: FeaturePageData['path'] }) {
  if (path === '/design-assistant') return <BrandKitVisual />;
  if (path === '/video-writer') return <VideoWriterVisual />;
  if (path === '/publishing-calendar') return <PublishingCalendarVisual />;
  if (path === '/progress-charts') return <ProgressChartsVisual />;
  if (path === '/writing-settings') return <WritingSettingsVisual />;
  return <WritingHabitVisual />;
}

function PublishingCalendarVisual() {
  const cells = [
    { label: 'YouTube', color: 'var(--brand-copper)' },
    null,
    { label: 'TikTok', color: 'var(--brand-obsidian)' },
    null,
    null,
    { label: 'Instagram', color: 'var(--brand-apricot)' },
    null,
    null,
    { label: 'YouTube', color: 'var(--brand-copper)' },
    null,
    null,
    { label: 'X', color: 'var(--brand-glacier)' },
    null,
    null,
  ];
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="flex items-center justify-between">
        <span className="text-[15px] font-bold">This month</span>
        <span className="text-[11px] font-semibold text-[var(--label-secondary)]">
          Plan and organize content for manual publishing
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span
            key={i}
            className="text-center text-[9.5px] font-bold text-[var(--label-tertiary)] pb-0.5"
          >
            {d}
          </span>
        ))}
        {cells.map((cell, i) => (
          <span
            key={i}
            className="h-9 rounded-md bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/50 relative"
          >
            {cell && (
              <span
                className="absolute inset-x-1 bottom-1 h-3.5 rounded-sm flex items-center justify-center text-[7.5px] font-bold text-white"
                style={{ backgroundColor: cell.color }}
              >
                {cell.label}
              </span>
            )}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[10.5px] font-bold text-[var(--label-tertiary)] uppercase tracking-wider">
          Heatmap view:
        </span>
        {['None', 'Density', 'Content Score', 'Best Time to Post'].map((mode, i) => (
          <span
            key={mode}
            className={
              i === 1
                ? 'text-[10px] font-bold px-2 py-1 rounded-md bg-[var(--accent)] text-[var(--brand-on-accent)]'
                : 'text-[10px] font-bold px-2 py-1 rounded-md bg-[var(--bg-secondary)] text-[var(--label-secondary)]'
            }
          >
            {mode}
          </span>
        ))}
      </div>
      <div className="bg-[var(--bg-secondary)]/60 border border-dashed border-[var(--separator)] rounded-xl px-4 py-3 flex items-center justify-between">
        <span className="text-[12px] font-semibold text-[var(--label-secondary)]">
          Unscheduled Content — drag drafts onto dates
        </span>
        <span className="text-[10.5px] font-bold px-2 py-1 rounded-md bg-[var(--brand-copper)]/20 text-[var(--brand-copper)]">
          Draft · YouTube
        </span>
      </div>
    </div>
  );
}

function ProgressChartsVisual() {
  const weeks = [
    { draft: 2, scheduled: 0, published: 0 },
    { draft: 1, scheduled: 1, published: 1 },
    { draft: 1, scheduled: 0, published: 2 },
    { draft: 2, scheduled: 1, published: 1 },
    { draft: 1, scheduled: 1, published: 2 },
    { draft: 1, scheduled: 2, published: 2 },
  ];
  const scale = 6;
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'Total Output', value: '21', color: 'var(--label-primary)' },
          { label: 'Published', value: '8', color: '#0FA968' },
          { label: 'Scheduled', value: '5', color: 'var(--accent)' },
          { label: 'In Progress', value: '8', color: '#8A8175' },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-xl px-3 py-2.5"
          >
            <div className="text-[9px] font-bold uppercase tracking-wider text-[var(--label-tertiary)]">
              {stat.label}
            </div>
            <div className="text-[19px] font-bold leading-tight" style={{ color: stat.color }}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>
      <div>
        <div className="flex items-end gap-2.5 h-28">
          {weeks.map((w, i) => (
            <div key={i} className="flex-1 flex flex-col justify-end h-full">
              <span
                className="w-full rounded-t-sm bg-[#8A8175]"
                style={{ height: `${(w.draft / scale) * 100}%` }}
              />
              <span
                className="w-full bg-[var(--accent)]"
                style={{ height: `${(w.scheduled / scale) * 100}%` }}
              />
              <span
                className="w-full rounded-b-sm bg-[#0FA968]"
                style={{ height: `${(w.published / scale) * 100}%` }}
              />
            </div>
          ))}
        </div>
        <div className="flex gap-2.5 mt-2">
          {weeks.map((_, i) => (
            <span
              key={i}
              className="flex-1 text-center text-[9px] font-bold text-[var(--label-tertiary)]"
            >
              Wk {i + 1}
            </span>
          ))}
        </div>
        <p className="text-[11px] text-[var(--label-secondary)] font-medium mt-3">
          Stacked weekly bars — Published, Scheduled, Draft — with the library-growth line climbing
          across the real chart. No target line: last week is the comparison.
        </p>
      </div>
    </div>
  );
}

function WritingSettingsVisual() {
  const rows = [
    {
      label: 'Tone of Voice',
      value: 'Casual',
      note: 'Professional · Casual · Humorous · Inspirational · Authoritative',
    },
    {
      label: 'Target Audience',
      value: 'Gen Z marketers',
      note: 'Your own words — who this video is for',
    },
    {
      label: 'Primary Goal',
      value: 'Engagement',
      note: 'Engagement · Conversion & Sales · Education · Brand Awareness',
    },
  ];
  return (
    <div className="space-y-4" aria-hidden="true">
      <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--label-tertiary)] block">
        Context &amp; Search Settings
      </span>
      {rows.map((row) => (
        <div
          key={row.label}
          className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-2xl px-4.5 py-3.5"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold">{row.label}</span>
            <span className="text-[12px] font-bold px-2.5 py-1 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--separator)]">
              {row.value} ▾
            </span>
          </div>
          <p className="text-[11px] text-[var(--label-secondary)] font-medium mt-1.5">{row.note}</p>
        </div>
      ))}
      <div className="flex items-center justify-between bg-[var(--accent)]/10 border border-[var(--accent)]/30 rounded-2xl px-4.5 py-3.5">
        <span className="text-[13px] font-bold text-[var(--accent)]">Optimize Search</span>
        <span className="text-[11px] font-semibold text-[var(--label-secondary)]">
          Uses all three choices above
        </span>
      </div>
      <p className="text-[11px] text-[var(--label-secondary)] font-medium">
        Menus and a text box inside the editor — not saved switches, and no video-length or
        vocabulary setting.
      </p>
    </div>
  );
}

function BrandKitVisual() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-[18px] bg-[var(--bg-secondary)] border border-[var(--separator)] flex items-center justify-center text-[var(--accent)] shrink-0">
          <Palette size={26} />
        </div>
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--accent)]">
            Channel Archetype
          </span>
          <div className="font-serif text-[22px] font-semibold leading-tight">
            The Friendly Teacher
          </div>
          <p className="text-[12.5px] text-[var(--label-secondary)] font-medium leading-relaxed mt-1">
            Personality and visual style, written out in plain words under the archetype.
          </p>
        </div>
      </div>
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--label-tertiary)] block mb-2.5">
          Color Palette
        </span>
        <div className="flex gap-2.5">
          {[
            { name: 'Primary', color: 'var(--brand-copper)' },
            { name: 'Secondary', color: 'var(--brand-apricot)' },
            { name: 'Accent', color: 'var(--brand-glacier)' },
            { name: 'Base', color: 'var(--brand-porcelain)' },
            { name: 'Dark', color: 'var(--brand-obsidian)' },
          ].map((swatch) => (
            <div key={swatch.name} className="flex flex-col items-center gap-1.5">
              <span
                className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl border border-[var(--separator)] shadow-sm"
                style={{ backgroundColor: swatch.color }}
              />
              <span className="text-[9.5px] font-semibold text-[var(--label-tertiary)]">
                {swatch.name}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3.5 bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-2xl px-4.5 py-3.5">
        <span className="font-serif text-[20px] font-bold leading-none">Aa</span>
        <div>
          <div className="text-[13px] font-semibold">Serif headlines</div>
          <div className="text-[11px] text-[var(--label-secondary)] font-medium">
            Primary Typeface
          </div>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-2xl p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--label-tertiary)] block mb-2">
            Engaging Angles
          </span>
          <div className="h-2 w-full rounded-full bg-[var(--label-tertiary)]/40 mb-2" />
          <div className="h-2 w-4/5 rounded-full bg-[var(--label-tertiary)]/40" />
        </div>
        <div className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-2xl p-4">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--label-tertiary)] block mb-2">
            Signature Phrases
          </span>
          <div className="flex gap-1.5">
            <span className="h-5 w-16 rounded-full bg-[var(--bg-tertiary)] border border-[var(--separator)]" />
            <span className="h-5 w-20 rounded-full bg-[var(--bg-tertiary)] border border-[var(--separator)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

function VideoWriterVisual() {
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="flex items-center gap-2.5 bg-[var(--brand-apricot)]/12 border border-[var(--brand-apricot)]/40 rounded-xl px-3.5 py-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--brand-apricot)] shrink-0">
          Packaging
        </span>
        <span className="text-[12px] font-semibold truncate">
          Title + hook promise, locked before scripting
        </span>
      </div>
      <div>
        <div className="font-serif text-[19px] font-semibold text-[var(--label-tertiary)]">
          Title or Hook
        </div>
        <div className="mt-3 space-y-2">
          <div className="h-2.5 w-full rounded-full bg-[var(--label-secondary)]/45" />
          <div className="h-2.5 w-11/12 rounded-full bg-[var(--label-tertiary)]/40" />
          <div className="h-2.5 w-full rounded-full bg-[var(--label-tertiary)]/40" />
          <div className="h-2.5 w-2/3 rounded-full bg-[var(--label-tertiary)]/40" />
        </div>
      </div>
      <div className="border-t border-[var(--separator)] pt-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[13px] font-bold">Retention Lab — your intro</span>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[var(--brand-glacier)]/15 text-[var(--brand-glacier)]">
            Retention score
          </span>
        </div>
        <div className="flex items-end gap-1.5 h-12">
          {[90, 82, 64, 55, 61].map((h, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
              <span
                className={
                  i < 2
                    ? 'w-full rounded-t bg-[var(--brand-glacier)]'
                    : 'w-full rounded-t bg-[var(--brand-apricot)]'
                }
                style={{ height: `${h}%` }}
              />
              <span className="text-[9px] font-bold text-[var(--label-tertiary)]">{i + 1}s</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-[var(--label-secondary)] font-medium mt-2.5">
          Attention, second by second, across your first 5 seconds — plus 5 rewritten hooks under
          the chart.
        </p>
      </div>
    </div>
  );
}

function WritingHabitVisual() {
  const tasks = [
    { text: 'Read industry news', done: true },
    { text: 'Comment on 5 posts', done: true },
    { text: 'Draft 3 hook variations', done: false },
  ];
  return (
    <div className="space-y-5" aria-hidden="true">
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--label-tertiary)]">
            Daily creator habits
          </span>
          <div className="text-[19px] font-bold tracking-tight leading-snug mt-1">
            Micro-habits compound into reach.
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold border border-[var(--brand-apricot)]/40 bg-[var(--brand-apricot)]/12 text-[var(--brand-apricot)] shrink-0">
          <Fire size={13} weight="fill" /> 1-day streak
        </span>
      </div>
      <div className="bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-2xl p-4">
        <div className="flex items-center justify-between text-[11.5px] font-semibold">
          <span className="text-[var(--label-secondary)]">
            Today&apos;s Progress:{' '}
            <span className="text-[var(--label-primary)]">2 of 3 completed</span>
          </span>
          <span className="font-mono font-bold text-[var(--accent)]">67%</span>
        </div>
        <div className="mt-2.5 h-2.5 w-full rounded-full bg-[var(--bg-tertiary)]">
          <div className="h-full w-[67%] rounded-full bg-[var(--brand-copper)]" />
        </div>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => (
          <div
            key={task.text}
            className="flex items-center gap-3 bg-[var(--bg-secondary)]/60 border border-[var(--separator)]/70 rounded-xl px-4 py-3"
          >
            <span
              className={
                task.done
                  ? 'w-5 h-5 rounded-md bg-[var(--accent)] text-[var(--brand-on-accent)] flex items-center justify-center shrink-0'
                  : 'w-5 h-5 rounded-md border-2 border-[var(--separator)] shrink-0'
              }
            >
              {task.done && <Check size={12} weight="bold" />}
            </span>
            <span
              className={
                task.done
                  ? 'text-[13.5px] font-medium text-[var(--label-tertiary)] line-through'
                  : 'text-[13.5px] font-semibold'
              }
            >
              {task.text}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
