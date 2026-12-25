// Audit PR 5 — Home declutter (AE-8), Dan's Dec 23, 2026 decisions:
// Daily Goals are the one daily system on Home, and the "One Lever" card
// is renamed "Your best next move" in plain words.
//
// Two layers, matching how this repo tests pages elsewhere:
//  1. pickResumeDraft (the pure rule that replaced the hidden
//     creatorJourney mission record's draft promotion on Home) is tested
//     behaviorally.
//  2. Dashboard.tsx is asserted at the source level: the mission record
//     is no longer read or advanced from Home, Daily Goals still render,
//     and no user-facing "One Lever" / "Act on signal" copy remains.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pickResumeDraft } from '../src/components/dashboardHelpers';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('pickResumeDraft — Home resume promotion without the mission record', () => {
  it('promotes the journey-seeded first-content draft', () => {
    const seeded = { id: 'a', type: 'content', journeyStep: 'first_content', status: 'Draft' };
    expect(pickResumeDraft([seeded])).toBe(seeded);
  });

  it('treats a missing status as a draft, and matches status case-insensitively', () => {
    const noStatus = { id: 'a', type: 'content', journeyStep: 'first_content' };
    expect(pickResumeDraft([noStatus])).toBe(noStatus);
    const lower = { id: 'b', type: 'content', journeyStep: 'first_content', status: 'draft' };
    expect(pickResumeDraft([lower])).toBe(lower);
  });

  it('does not promote a journey project that is no longer a draft', () => {
    const published = {
      id: 'a',
      type: 'content',
      journeyStep: 'first_content',
      status: 'Published',
    };
    expect(pickResumeDraft([published])).toBeUndefined();
  });

  it('does not promote ordinary drafts — they stay recent projects, not the spotlight', () => {
    const plain = { id: 'a', type: 'content', status: 'Draft' };
    const otherStep = { id: 'b', type: 'content', journeyStep: 'brand', status: 'Draft' };
    expect(pickResumeDraft([plain, otherStep])).toBeUndefined();
  });

  it('ignores non-content projects and empty lists', () => {
    const brandProject = { id: 'a', type: 'brand', journeyStep: 'first_content', status: 'Draft' };
    expect(pickResumeDraft([brandProject])).toBeUndefined();
    expect(pickResumeDraft([])).toBeUndefined();
  });

  it('skips past a published journey project to a later seeded draft', () => {
    const published = {
      id: 'a',
      type: 'content',
      journeyStep: 'first_content',
      status: 'Published',
    };
    const seeded = { id: 'b', type: 'content', journeyStep: 'first_content', status: 'Draft' };
    expect(pickResumeDraft([published, seeded])).toBe(seeded);
  });
});

describe('Dashboard (Home) after Audit PR 5', () => {
  const dashboard = read('../src/components/Dashboard.tsx');

  it('keeps Daily Goals as the daily system on Home', () => {
    expect(dashboard).toContain('<DailyGoalTracker');
  });

  it('no longer reads or advances the creatorJourney mission record', () => {
    expect(dashboard).not.toContain('recordJourneyEvent');
    expect(dashboard).not.toContain('CreatorJourney');
    expect(dashboard).not.toContain("from 'firebase/firestore'");
    expect(dashboard).not.toContain('isJourneyLoading');
  });

  it('promotes the resume draft through the plain pickResumeDraft rule', () => {
    expect(dashboard).toContain('pickResumeDraft(contentProjects)');
  });

  it('renames the lever card in plain words, with a plain button', () => {
    expect(dashboard).toContain('Your best next move: ${oneLever.title}');
    expect(dashboard).toContain('actionLabel="Do this next"');
    expect(dashboard).not.toContain('One Lever');
    expect(dashboard).not.toContain('Act on signal');
  });

  it('drops the command-center jargon from the connect insight', () => {
    expect(dashboard).not.toContain('command center');
    expect(dashboard).toContain('based on your real numbers');
  });

  it('shows real YouTube stats instead of heuristic revenue or zeroed engagement', () => {
    expect(dashboard).toContain("label: 'Subscribers'");
    expect(dashboard).toContain("label: 'Total Views'");
    expect(dashboard).toContain("label: 'YouTube Videos'");
    expect(dashboard).not.toContain('Revenue Estimate');
    expect(dashboard).not.toContain('engagementRate');
  });
});
