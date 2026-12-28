import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import LoadingScreen from '../src/components/LoadingScreen';

it('keeps the same accessible Stack B at first paint and during workspace loading', () => {
  const html = readFileSync('index.html', 'utf8');
  const fallback = renderToStaticMarkup(React.createElement(LoadingScreen));
  for (const screen of [html, fallback]) {
    expect(screen).toContain('role="status"');
    expect(screen).toContain('src="/brand/logos/stack-b-primary.svg"');
    expect(screen).toContain('width="136"');
    expect(screen).toContain('Opening your workspace');
    expect(screen).toContain('bravlo-launch-feedback');
    expect(screen).toContain('bravlo-launch-track');
  }
});
