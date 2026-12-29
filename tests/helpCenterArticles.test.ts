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

// Article text with the coming-soon blocks left out. Planned features
// (today: Ken Burns motion and voice profiles in Video Studio, plus a
// walkthrough video at the end of every article) may be named inside
// a coming-soon block and nowhere else — the claim checks below run
// against this text.
const articleTextOutsideComingSoon = HELP_CENTER_SECTIONS.map((section) => {
  const article = HELP_CENTER_ARTICLES[section.id];
  return helpArticlePlainText({
    ...article,
    blocks: article.blocks.filter((block) => block.type !== 'coming-soon'),
  });
}).join('\n');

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
    // not "Generate Brand Identity". Ken Burns and voice profiles are
    // planned features Dan treats as specs: since 2026-12-23 they may
    // be named inside a coming-soon block only (see the coming-soon
    // test below), never as features that exist today — so this check
    // runs against the article text outside coming-soon blocks.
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
      expect(articleTextOutsideComingSoon).not.toContain(banned);
    }
  });

  it('names Ken Burns and voice profiles only inside the Video Studio coming-soon block', () => {
    const comingSoonBlocks = HELP_CENTER_SECTIONS.flatMap((section) =>
      HELP_CENTER_ARTICLES[section.id].blocks
        .filter((block) => block.type === 'coming-soon')
        .map((block) => ({ sectionId: section.id, block })),
    );
    const blockText = (block: (typeof comingSoonBlocks)[number]['block']) =>
      block.type === 'coming-soon' ? `${block.title} ${block.text}` : '';
    // Two kinds of coming-soon blocks exist: the Video Studio feature
    // note and one walkthrough-video note per article (see the next
    // test). Ken Burns and voice profiles may be named in exactly one
    // block — the Video Studio feature note — which says plainly they
    // are not in the app yet.
    const kenBurnsBlocks = comingSoonBlocks.filter(({ block }) =>
      blockText(block).includes('Ken Burns'),
    );
    expect(kenBurnsBlocks).toHaveLength(1);
    expect(kenBurnsBlocks[0].sectionId).toBe('video-studio');
    const text = blockText(kenBurnsBlocks[0].block);
    expect(text).toContain('Voice profiles');
    expect(text).toContain('not in the app yet');
    // The walkthrough notes must not smuggle the removed claims back
    // in, and must not name the Video Studio features either.
    for (const { block } of comingSoonBlocks) {
      if (block === kenBurnsBlocks[0].block) continue;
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
        'Voice profile',
      ]) {
        expect(blockText(block)).not.toContain(banned);
      }
    }
    // Both renderers must draw the block as a labeled coming-soon
    // callout, not as ordinary article text.
    for (const page of [
      '../src/components/landing/HelpCenterPage.tsx',
      '../src/components/HelpArticle.tsx',
    ]) {
      const src = read(page);
      expect(src).toContain("case 'coming-soon'");
      expect(src).toContain('Coming soon');
    }
  });

  it('ends every article with a walkthrough-video coming-soon note', () => {
    // Dan decided on 2026-12-23 that the old in-app per-article
    // walkthrough placeholders are a planned feature too: each article
    // carries exactly one walkthrough coming-soon block, titled after
    // its old placeholder, saying plainly the video is not in the app
    // yet. (Text callouts only — the old stock photos stay out.)
    const expectedTitles: Record<string, string> = {
      'getting-started': 'Bravlo Setup Walkthrough',
      branding: 'Designing Your Digital DNA',
      'studio-workflow': 'Writing Faster with AI',
      'scene-planner': 'Automated Shot Lists',
      'retention-lab': 'Fixing Your Hooks',
      'video-studio': 'Prototyping a Video',
      'first-dollar': 'Monetizing Your Micro-Audience',
    };
    for (const section of HELP_CENTER_SECTIONS) {
      const walkthroughBlocks = HELP_CENTER_ARTICLES[section.id].blocks.filter(
        (block) =>
          block.type === 'coming-soon' && /walkthrough/i.test(`${block.title} ${block.text}`),
      );
      expect(walkthroughBlocks, `walkthrough note in ${section.id}`).toHaveLength(1);
      const block = walkthroughBlocks[0];
      const text = block.type === 'coming-soon' ? `${block.title} ${block.text}` : '';
      expect(text).toContain(expectedTitles[section.id]);
      expect(text).toContain('walkthrough video');
      expect(text).toContain('not in the app yet');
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

describe('Single source for in-app and public help', () => {
  it('renders the in-app articles from the same shared data as the public page', () => {
    const inApp = read('../src/components/HelpArticle.tsx');
    expect(inApp).toContain('HELP_CENTER_ARTICLES');
    expect(inApp).toContain("from './landing/helpCenterData'");
    // The old hand-written in-app article copies are gone: none of
    // their text — including the claims the app does not back up and
    // the stock-photo blocks — may live in the component anymore.
    for (const leftover of [
      'images.unsplash.com',
      'Identity Architect',
      '80%',
      'Gumroad',
      'Sponsorship Outbound',
      'Generate Brand Identity',
      'rich text editor',
      'First Dollar Dashboard',
      'Content Studio Workflow',
    ]) {
      expect(inApp).not.toContain(leftover);
    }
  });

  it('renders the in-app section list and FAQs from the shared data', () => {
    const inApp = read('../src/components/HelpCenter.tsx');
    expect(inApp).toContain('HELP_CENTER_SECTIONS');
    expect(inApp).toContain('HELP_CENTER_FAQS');
    expect(inApp).toContain("from './landing/helpCenterData'");
  });

  it('has no decorative Yes/No feedback buttons left in either article view', () => {
    // Removed 2026-12-23 at Dan's direction: the buttons recorded
    // nothing. They may return once they actually store feedback.
    for (const page of [
      '../src/components/HelpArticle.tsx',
      '../src/components/landing/HelpCenterPage.tsx',
    ]) {
      expect(read(page)).not.toContain('Was this article helpful');
    }
  });
});
