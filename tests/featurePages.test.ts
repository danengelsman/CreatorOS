import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { FEATURE_PAGES, FEATURE_PAGE_LIST } from '../src/components/landing/featurePageData';

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('Public feature detail pages', () => {
  it('defines exactly the six approved pages at their short paths', () => {
    expect(FEATURE_PAGE_LIST.map((p) => p.path)).toEqual([
      '/design-assistant',
      '/video-writer',
      '/writing-habit',
      '/publishing-calendar',
      '/progress-charts',
      '/writing-settings',
    ]);
    expect(FEATURE_PAGES.designAssistant.path).toBe('/design-assistant');
    expect(FEATURE_PAGES.videoWriter.path).toBe('/video-writer');
    expect(FEATURE_PAGES.writingHabit.path).toBe('/writing-habit');
    expect(FEATURE_PAGES.publishingCalendar.path).toBe('/publishing-calendar');
    expect(FEATURE_PAGES.progressCharts.path).toBe('/progress-charts');
    expect(FEATURE_PAGES.writingSettings.path).toBe('/writing-settings');
  });

  it('gives every page the full beginner structure', () => {
    for (const page of FEATURE_PAGE_LIST) {
      expect(page.headline).toBeTruthy();
      expect(page.intro).toBeTruthy();
      expect(page.visualTitle).toBeTruthy();
      expect(page.annotations.length).toBeGreaterThanOrEqual(3);
      expect(page.steps.length).toBeGreaterThanOrEqual(4);
      page.steps.forEach((step) => {
        expect(step.title).toBeTruthy();
        expect(step.body).toBeTruthy();
      });
      expect(page.exampleBody).toBeTruthy();
      expect(page.gets.length).toBeGreaterThanOrEqual(4);
      expect(page.faqs.length).toBeGreaterThanOrEqual(3);
      page.faqs.forEach((faq) => {
        expect(faq.q).toBeTruthy();
        expect(faq.a).toBeTruthy();
      });
      expect(page.ctaLabel).toBeTruthy();
    }
  });

  it('registers the three routes outside the _auth guard, with no auth redirect', () => {
    // A route only bounces a logged-out visitor to /login if it lives under
    // the _auth layout (whose beforeLoad throws the redirect) or carries its
    // own guard. These route files must do neither — they are top-level
    // createFileRoute definitions with a plain component.
    for (const path of ['/design-assistant', '/video-writer', '/writing-habit']) {
      const src = read(`../src/routes${path}.tsx`);
      expect(src).toContain(`createFileRoute('${path}')`);
      expect(src).not.toContain(`createFileRoute('/_auth`);
      expect(src).not.toContain('beforeLoad');
      expect(src).not.toContain('redirect');
    }
  });

  it('includes the three routes in the generated route tree as root children', () => {
    const tree = read('../src/routeTree.gen.ts');
    for (const path of ['/design-assistant', '/video-writer', '/writing-habit']) {
      expect(tree).toContain(`'${path}': typeof`);
      expect(tree).toContain(`path: '${path}'`);
      expect(tree).toContain('parentRoute: typeof rootRouteImport');
    }
  });

  it('points the three homepage card links at the new public pages', () => {
    const features = read('../src/components/landing/LandingFeatures.tsx');
    expect(features).toContain("navigate?.('/design-assistant')");
    expect(features).toContain("navigate?.('/video-writer')");
    expect(features).toContain("navigate?.('/writing-habit')");
    // The writing-habit card previously sent logged-out visitors to the
    // guarded /roadmap route; that target must be gone from the card.
    expect(features).not.toContain("navigate?.('/roadmap')");
  });
});

describe('Public feature detail pages — second row', () => {
  const ROW2_PATHS = ['/publishing-calendar', '/progress-charts', '/writing-settings'] as const;

  it('registers the three new routes outside the _auth guard, with no auth redirect', () => {
    for (const path of ROW2_PATHS) {
      const src = read(`../src/routes${path}.tsx`);
      expect(src).toContain(`createFileRoute('${path}')`);
      expect(src).not.toContain(`createFileRoute('/_auth`);
      expect(src).not.toContain('beforeLoad');
      expect(src).not.toContain('redirect');
    }
  });

  it('includes the three new routes in the generated route tree as root children', () => {
    const tree = read('../src/routeTree.gen.ts');
    for (const path of ROW2_PATHS) {
      expect(tree).toContain(`'${path}': typeof`);
      expect(tree).toContain(`path: '${path}'`);
      expect(tree).toContain('parentRoute: typeof rootRouteImport');
    }
  });

  it('points the second-row homepage card links at the new public pages', () => {
    const features = read('../src/components/landing/LandingFeatures.tsx');
    expect(features).toContain("navigate?.('/publishing-calendar')");
    expect(features).toContain("navigate?.('/progress-charts')");
    expect(features).toContain("navigate?.('/writing-settings')");
  });

  it('leaves no feature-card link wired to the sign-in action', () => {
    const features = read('../src/components/landing/LandingFeatures.tsx');
    // All six card links now navigate to public pages; the only remaining
    // onSignIn reference is the prop type declaration (the parent still
    // passes it for the landing page's own CTAs elsewhere).
    expect(features).not.toContain('onClick={onSignIn}');
    expect(features.match(/navigate\?\.\('/g)?.length).toBe(6);
  });
});
