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
