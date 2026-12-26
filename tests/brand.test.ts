import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planName } from '../src/lib/brand';

describe('Bravlo product naming', () => {
  it('shows the same Lite name for new accounts and legacy free accounts', () => {
    for (const tier of [undefined, null, '', 'Free', 'free', 'lite', 'Lite']) {
      expect(planName(tier)).toBe('Bravlo Lite');
    }
  });

  it('keeps plan labels separate from billing and access', () => {
    expect(planName('pro')).toBe('Bravlo Pro');
    expect(planName(' Plus ')).toBe('Bravlo Plus');
    expect(planName('unknown')).toBe('Bravlo');
  });

  it('uses Bravlo in the browser title, app metadata and search listings', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('<title>Bravlo');
    expect(JSON.parse(readFileSync('metadata.json', 'utf8')).name).toBe('Bravlo');
    const listings = [
      ...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    ].map(([, json]) => JSON.parse(json));
    expect(listings.map((entry) => entry.name)).toEqual(['Bravlo', 'Bravlo', 'Bravlo']);
    expect(listings[0].offers.price).toBe('0');
  });
});

describe('Stack B assets', () => {
  it('ships the flat, outlined logos without a font dependency', () => {
    for (const variant of ['horizontal', 'stacked', 'stack-b']) {
      const svg = readFileSync(`public/brand/logos/${variant}-primary.svg`, 'utf8');
      expect(svg).toContain('#9C7358');
      expect(svg).toContain('#8FBCCB');
      if (variant !== 'stack-b') expect(svg).toContain('#E9E4DB');
      expect(svg).not.toMatch(/<(text|linearGradient|radialGradient|filter)\b/i);
    }
  });

  it('uses the same obsidian background for the browser and installed app and provides both icon sizes', () => {
    const manifest = JSON.parse(readFileSync('public/brand/manifest.webmanifest', 'utf8'));
    expect(manifest.theme_color).toBe('#050507');
    expect(manifest.background_color).toBe(manifest.theme_color);
    expect(readFileSync('index.html', 'utf8')).toContain(
      `name="theme-color" content="${manifest.theme_color}"`,
    );
    for (const size of [192, 512]) {
      const icon = manifest.icons.find(
        (entry: { sizes: string }) => entry.sizes === `${size}x${size}`,
      );
      const png = readFileSync(`public/brand/${icon.src}`);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
    }
  });
});
