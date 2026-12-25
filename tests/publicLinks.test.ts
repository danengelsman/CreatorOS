import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ROADMAP_STEPS } from '../src/components/RoadmapStepper';
import { HELP_CENTER_FAQS } from '../src/components/landing/helpCenterData';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('Public legal pages (privacy / terms)', () => {
  it('registers /privacy and /terms outside the _auth guard, with no auth redirect', () => {
    for (const path of ['/privacy', '/terms']) {
      const src = read(`../src/routes${path}.tsx`);
      expect(src).toContain(`createFileRoute('${path}')`);
      expect(src).not.toContain(`createFileRoute('/_auth`);
      expect(src).not.toContain('beforeLoad');
      expect(src).not.toContain('redirect');
    }
  });

  it('renders the existing policy components instead of new legal text', () => {
    expect(read('../src/routes/privacy.tsx')).toContain('PrivacyPolicy');
    expect(read('../src/routes/terms.tsx')).toContain('TermsOfService');
    expect(read('../src/components/PrivacyPolicy.tsx')).toContain('Privacy Policy');
    expect(read('../src/components/TermsOfService.tsx')).toContain('Terms of Service');
  });

  it('satisfies Google OAuth Limited Use and YouTube API Services policy disclosures', () => {
    const privacy = read('../src/components/PrivacyPolicy.tsx');
    const terms = read('../src/components/TermsOfService.tsx');

    // Mandatory Google API Services User Data Policy & Limited Use affirmation
    expect(privacy).toContain('https://developers.google.com/terms/api-services-user-data-policy');
    expect(privacy).toContain('Limited Use requirements');

    // Mandatory YouTube API Services disclosures (Google Privacy Policy + revocation link)
    expect(privacy).toContain('YouTube API Services');
    expect(privacy).toContain('http://www.google.com/policies/privacy');
    expect(privacy).toContain('https://security.google.com/settings/security/permissions');

    // Exact read-only scopes disclosed; no false video-upload claim or dead @creatoros.ai email
    expect(privacy).toContain('https://www.googleapis.com/auth/youtube.readonly');
    expect(privacy).toContain('https://www.googleapis.com/auth/yt-analytics.readonly');
    expect(privacy).not.toContain('necessary to upload videos');
    expect(privacy).not.toContain('privacy@creatoros.ai');
    expect(privacy).toContain('danengelsman@gmail.com');

    // Mandatory YouTube Terms of Service link & honest free-beta billing copy
    expect(terms).toContain('https://www.youtube.com/t/terms');
    expect(terms).not.toContain('All payments are non-refundable');
    expect(terms).toContain('danengelsman@gmail.com');
  });
});

describe('Public roadmap and help center pages', () => {
  it('registers /public-roadmap and /help-center outside the _auth guard', () => {
    for (const path of ['/public-roadmap', '/help-center']) {
      const src = read(`../src/routes${path}.tsx`);
      expect(src).toContain(`createFileRoute('${path}')`);
      expect(src).not.toContain(`createFileRoute('/_auth`);
      expect(src).not.toContain('beforeLoad');
      expect(src).not.toContain('redirect');
    }
  });

  it('includes all four new routes in the generated route tree as root children', () => {
    const tree = read('../src/routeTree.gen.ts');
    for (const path of ['/privacy', '/terms', '/public-roadmap', '/help-center']) {
      expect(tree).toContain(`'${path}': typeof`);
      expect(tree).toContain(`path: '${path}'`);
      expect(tree).toContain('parentRoute: typeof rootRouteImport');
    }
  });

  it('shows the real 8 roadmap steps on the public roadmap page', () => {
    expect(ROADMAP_STEPS).toHaveLength(8);
    expect(ROADMAP_STEPS.map((s) => s.id)).toEqual([
      'direction',
      'person',
      'small_offer',
      'brand',
      'first_content',
      'audience',
      'offer',
      'launch',
    ]);
    // The page renders the app's own step list rather than a copied one.
    expect(read('../src/components/landing/PublicRoadmapPage.tsx')).toContain('ROADMAP_STEPS');
  });

  it('mirrors the real in-app help sections and FAQs', () => {
    // Since the single-source cleanup, the in-app Help Center no
    // longer carries its own copies of the section list or the FAQs:
    // it renders HELP_CENTER_SECTIONS and HELP_CENTER_FAQS from the
    // shared data module, so the mirror holds by construction. FAQ #4
    // is the one intentional exception to the word-for-word mirror —
    // see the dedicated test below.
    const helpCenter = read('../src/components/HelpCenter.tsx');
    expect(helpCenter).toContain('HELP_CENTER_SECTIONS');
    expect(helpCenter).toContain('HELP_CENTER_FAQS');
    expect(helpCenter).toContain("from './landing/helpCenterData'");
  });

  it('gives FAQ #4 a truthful public answer that differs from the in-app one on purpose', () => {
    const helpCenter = read('../src/components/HelpCenter.tsx');
    const publicFaq4 = HELP_CENTER_FAQS.find((faq) => faq.id === 'faq-4');
    expect(publicFaq4).toBeDefined();
    // The in-app answer points at the ticket form at the bottom of that
    // same page — true there, so it stays.
    expect(helpCenter).toContain(
      'Use the Account Support section at the bottom of this page to submit a new support ticket.',
    );
    // The public page has no form at its bottom, so the public answer
    // must not repeat that claim; it says where tickets live instead,
    // and publishes the support email Dan confirmed he monitors
    // (danengelsman@gmail.com, confirmed Dec 20, 2026).
    expect(publicFaq4!.answer).not.toContain('bottom of this page');
    expect(publicFaq4!.answer).toContain('Account Support');
    expect(publicFaq4!.answer).toContain('Sign in');
    expect(publicFaq4!.answer).toContain('danengelsman@gmail.com');
  });
});

describe('Landing header and footer link targets', () => {
  it('points Public Roadmap and Help Center at the new public pages', () => {
    const header = read('../src/components/landing/LandingHeader.tsx');
    expect(header).toContain("navigate?.('/public-roadmap')");
    expect(header).toContain("navigate?.('/help-center')");
    // The guarded in-app routes must be gone from the header — a
    // logged-out click on them bounced to /login.
    expect(header).not.toContain("navigate?.('/roadmap')");
    expect(header).not.toContain("navigate?.('/help')");
  });

  it('points the footer 30-Day challenge at /writing-habit and help at /help-center', () => {
    const footer = read('../src/components/landing/LandingFooter.tsx');
    expect(footer).toContain("navigate?.('/writing-habit')");
    expect(footer).toContain("navigate?.('/help-center')");
    expect(footer).not.toContain("navigate?.('/roadmap')");
    expect(footer).not.toContain("navigate?.('/help')");
    // Privacy and terms links stay — they now land on real routes.
    expect(footer).toContain("navigate?.('/privacy')");
    expect(footer).toContain("navigate?.('/terms')");
  });
});
