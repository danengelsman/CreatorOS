import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { filterHelpContent, helpTextMatches } from '../src/lib/helpSearch';
import { HELP_CENTER_FAQS, HELP_CENTER_SECTIONS } from '../src/components/landing/helpCenterData';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('help search filtering (shared by public and in-app help)', () => {
  it('matches case-insensitively and requires every query word', () => {
    expect(helpTextMatches('Diagnose and optimize your video hooks.', 'VIDEO hooks')).toBe(true);
    expect(helpTextMatches('Diagnose and optimize your video hooks.', 'video branding')).toBe(
      false,
    );
    expect(helpTextMatches('Anything at all', '   ')).toBe(true);
  });

  it('returns everything for an empty query', () => {
    expect(filterHelpContent(HELP_CENTER_SECTIONS, '', (s) => s.title)).toHaveLength(
      HELP_CENTER_SECTIONS.length,
    );
    expect(filterHelpContent(HELP_CENTER_FAQS, '  ', (f) => f.question)).toHaveLength(
      HELP_CENTER_FAQS.length,
    );
  });

  it('keeps items whose title or description matches the query', () => {
    const result = filterHelpContent(
      HELP_CENTER_SECTIONS,
      'retention',
      (s) => `${s.title} ${s.description}`,
    );
    expect(result.map((s) => s.id)).toEqual(['retention-lab']);
  });

  it('hides everything for a query that matches nothing', () => {
    expect(
      filterHelpContent(HELP_CENTER_SECTIONS, 'zzzznonsense', (s) => `${s.title} ${s.description}`),
    ).toEqual([]);
    expect(
      filterHelpContent(HELP_CENTER_FAQS, 'zzzznonsense', (f) => `${f.question} ${f.answer}`),
    ).toEqual([]);
  });

  it('matches FAQ questions and answers', () => {
    const result = filterHelpContent(
      HELP_CENTER_FAQS,
      'scene planner',
      (f) => `${f.question} ${f.answer}`,
    );
    expect(result.map((f) => f.id)).toEqual(['faq-3']);
  });

  it('is wired into both help pages', () => {
    expect(read('../src/components/landing/HelpCenterPage.tsx')).toContain('filterHelpContent');
    expect(read('../src/components/HelpCenter.tsx')).toContain('filterHelpContent');
  });
});

describe('in-app help page labels', () => {
  it('titles the page "Help Center" and keeps "Account Support" for the ticket section', () => {
    const helpCenter = read('../src/components/HelpCenter.tsx');
    expect(helpCenter).toMatch(/<h1[^>]*>\s*Help Center\s*<\/h1>/);
    expect(helpCenter).toContain('Account Support');
    expect(helpCenter).toContain('Contact Architect Support');
  });
});
