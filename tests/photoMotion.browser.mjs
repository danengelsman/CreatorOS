/* global process, window, document, console, Buffer */
// Run after npm run build with node tests/photoMotion.browser.mjs.
// Exercises a real crop and the submission boundary without contacting a provider.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
const source = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {PhotoAnimator} from './src/components/PhotoAnimator';
import {animatePhoto} from './src/services/photoMotion';
window.sent=[];
const root=createRoot(document.getElementById('root'));
window.run=(ratio)=>root.render(<PhotoAnimator key={ratio} aspectRatio={ratio} remaining={4} replacing={false} seconds={8}
 submit={request=>animatePhoto(request,{uid:'example',isCurrent:()=>true})}><button>Generate clip</button></PhotoAnimator>);
window.run('16:9');
`;
const result = await build({
  stdin: { contents: source, resolveDir: process.cwd(), loader: 'tsx' },
  bundle: true,
  write: false,
  plugins: [
    {
      name: 'fake-server',
      setup(b) {
        b.onResolve({ filter: /\/firebase$/ }, () => ({ path: 'api', namespace: 'fake' }));
        b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({
          contents: `
    export async function apiFetch(path,init){
     if(init.body)window.sent.push({path,...JSON.parse(init.body)});
     return {json:async()=>({provider:'Google',lastFrame:window.endSupported,durations:[8]})};
    }`,
        }));
      },
    },
  ],
});
const css = readdirSync('dist/assets').find((n) => /^index-.*\.css$/.test(n));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
try {
  const page = await browser.newPage({
    viewport: { width: 620, height: 900 },
    colorScheme: 'dark',
  });
  await page.route('**/*', (route) => route.abort());
  await page.setContent(
    '<!DOCTYPE html><meta name="viewport" content="width=device-width,initial-scale=1"><main id="root" class="mx-auto max-w-xl p-5 rounded-xl bg-[var(--bg-secondary)]"></main>',
  );
  await page.addStyleTag({
    content: readFileSync('dist/assets/' + css, 'utf8').replace(/@import"[^"]+";/g, ''),
  });
  await page.addScriptTag({ content: result.outputFiles[0].text });
  page.setDefaultTimeout(6000);
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  for (const end of [true, false]) {
    await page.evaluate((v) => {
      window.endSupported = v;
      window.sent = [];
      window.run(v ? '16:9' : '9:16');
    }, end);
    if (!end) await page.setViewportSize({ width: 360, height: 950 });
    await click('Animate a photo');
    await page.getByLabel('First frame', { exact: true }).waitFor({ state: 'attached' });
    assert.equal(await page.getByLabel('Last frame (optional)').count(), end ? 1 : 0);
    const photo = async (label, name, colour) => {
      // The in-memory fixtures also work when the iPhone repo isn't checked out.
      const data = await page.evaluate((color) => {
        const c = document.createElement('canvas');
        c.width = 400;
        c.height = 300;
        const ctx = c.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 400, 300);
        return c.toDataURL().split(',')[1];
      }, colour);
      await page
        .getByLabel(label, { exact: true })
        .setInputFiles(
          process.env.PHOTO_DIR
            ? process.env.PHOTO_DIR + '/' + name
            : { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') },
        );
      await page
        .getByAltText(label === 'First frame' ? 'Starting crop' : 'Ending crop')
        .evaluate((node) => node.decode());
    };
    await photo('First frame', 'dawn.png', '#cc9966');
    if (end) await photo('Last frame (optional)', 'summit.png', '#99ccdd');
    await click('Orbit');
    await page
      .getByLabel('Motion description')
      .fill('Glide around the mountain as sunlight fills the valley.');
    assert.equal(await page.evaluate(() => window.sent.length), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const preview = await page
      .locator('img')
      .evaluateAll((nodes) =>
        nodes.map((n) => [n.naturalWidth, n.naturalHeight, n.src.split(',')[1]]),
      );
    assert.deepEqual(preview[0].slice(0, 2), end ? [1280, 720] : [720, 1280]);
    if (process.env.PREVIEW_DIR)
      await page
        .locator('#root')
        .screenshot({ path: process.env.PREVIEW_DIR + '/' + (end ? 'wide' : 'portrait') + '.png' });
    await click('Animate 8s clip');
    const jobs = await page.evaluate(() => window.sent);
    assert.equal(jobs.length, 1);
    const [job] = jobs;
    assert.equal(job.path, '/api/gemini/animate-video');
    assert.equal(job.firstFrame, preview[0][2]);
    assert.equal(job.lastFrame, preview[1]?.[2]);
    assert.match(job.prompt, /orbit/);
    assert.equal(job.durationSeconds, 8);
    await click('Cancel');
    assert.equal(await page.locator('img').count(), 0);
  }
  console.log(
    'Passed first frame, optional end, crops, motion, consent, cancellation and both sizes.',
  );
} finally {
  await browser.close();
}
