import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  HELP_CENTER_ARTICLES,
  HELP_CENTER_SECTIONS,
  helpArticlePlainText,
} from '../src/components/landing/helpCenterData';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const allArticleText = HELP_CENTER_SECTIONS.map((section) =>
  helpArticlePlainText(HELP_CENTER_ARTICLES[section.id]),
).join('\n');

describe('Public help center articles', () => {
  it('publishes an article for every help section, titled like the section', () => {
    for (const section of HELP_CENTER_SECTIONS) {
      const article = HELP_CENTER_ARTICLES[section.id];
      expect(article, `article for ${section.id}`).toBeDefined();
      expect(article.title).toBe(section.title);
      expect(article.blocks.length).toBeGreaterThan(0);
    }
  });

  it('carries over no stock photo, "Coming soon" badge, or placeholder', () => {
    expect(allArticleText).not.toContain('unsplash');
    expect(allArticleText).not.toContain('Coming soon');
    // The renderer for the public page must not pull the in-app article
    // component (which contains the stock-photo block) into the page.
    const page = read('../src/components/landing/HelpCenterPage.tsx');
    expect(page).not.toContain("from '../HelpArticle'");
    expect(page).not.toContain('images.unsplash.com');
  });

  it('does not repeat claims the app does not back up', () => {
    // Checked against the app on 2026-12-20: TikTok analytics are
    // display-only, the Retention Lab has no "80%" figure, First Dollar
    // has no subscriber tiers or Gumroad/sponsorship unlocking, the
    // Video Studio has no Ken Burns effects or voice profiles, the
    // brand flow is not called "Identity Architect", and its button is
    // not "Generate Brand Identity".
    for (const banned of [
      '80%',
      'Identity Architect',
      'Generate Brand Identity',
      'Ken Burns',
      'Gumroad',
      'Sponsorship Outbound',
      'rich text editor',
      'First Dollar dashboard',
      'voice profile',
    ]) {
      expect(allArticleText).not.toContain(banned);
    }
  });

  it('states the TikTok analytics limit in Getting Started', () => {
    const text = helpArticlePlainText(HELP_CENTER_ARTICLES['getting-started']);
    expect(text).toContain('TikTok analytics are not available yet');
    expect(text).toContain('views, subscribers, and videos');
  });

  it('describes the real three First Dollar steps', () => {
    const text = helpArticlePlainText(HELP_CENTER_ARTICLES['first-dollar']);
    expect(text).toContain('Choose a direction you can start with');
    expect(text).toContain('Name one person you can help');
    expect(text).toContain('Sketch a small way to help');
  });

  it('describes the Video Studio formats the app really offers', () => {
    const text = helpArticlePlainText(HELP_CENTER_ARTICLES['video-studio']);
    expect(text).toContain('9:16');
    expect(text).toContain('16:9');
  });

  it('renders the articles and the Contact Support block on the public page', () => {
    const page = read('../src/components/landing/HelpCenterPage.tsx');
    expect(page).toContain('HELP_CENTER_ARTICLES');
    expect(page).toContain('Contact Support');
    expect(page).toContain('Account Support section at the bottom of that');
  });
});
