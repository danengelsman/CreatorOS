// Offline regression for edits during renders. Use the real hook and React state,
// replacing only the account, provider and storage boundaries.
import assert from 'node:assert/strict';
import process from 'node:process';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    contents: `
      import React, { useState, useEffect } from 'react';
      import { createRoot } from 'react-dom/client';
      import { useSceneClipGeneration } from './src/hooks/useSceneClipGeneration';
      const scene = { id:'scene-1', seconds:5, videoPrompt:'First', clipStatus:'none',
        clipUrl:'', clipStoragePath:'', clipUpdatedAt:'' };
      function View() {
        const [storyboard, set] = useState({aspectRatio:'16:9', scenes:[scene]});
        const { generateSceneClip } = useSceneClipGeneration({
          storyboard, onStoryboardChange:set, projectId:'one',
          user:{uid:'alex'}, isCurrentOwner:()=>true, showToast:msg=>window.toast=msg
        });
        useEffect(()=>{
          window.scene = storyboard.scenes[0];
          window.edit = patch => set({...storyboard, scenes:[{...window.scene,...patch}]});
          window.start = () => { window.job = generateSceneClip(window.scene); };
        },[storyboard]);
        return null;
      }
      window.writes = 0;
      createRoot(document.getElementById('root')).render(React.createElement(View));
    `,
  },
  bundle: true,
  write: false,
  platform: 'browser',
  plugins: [
    {
      name: 'offline',
      setup(b) {
        b.onResolve(
          { filter: /^\.\.\/(firebase|services\/(gemini|sceneClipStorage|photoMotion))$/ },
          () => ({ path: 'mock', namespace: 'offline' }),
        );
        b.onLoad({ filter: /.*/, namespace: 'offline' }, () => ({
          contents: `
      export const auth = { currentUser:{ uid:'alex' } };
      export const generateVideo = () => new Promise(resolve=>{
        window.finish = () => resolve({done:true,uri:'fixture'});
      });
      export const getOperationStatus = () => { throw Error('unexpected poll'); };
      export const animatePhoto = getOperationStatus;
      export const fetchVideoDownloadResponse = () => new Blob(['sample']);
      export const uploadSceneClip = () => {
        window.writes++;
        throw Error('upload failed');
      };
    `,
        }));
      },
    },
  ],
});

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage();
  await page.route('**/*', (route) => route.abort());
  await page.setContent('<div id="root"></div>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.waitForFunction('!!window.start');
  await page.evaluate('start()');
  await page.waitForFunction('scene.clipStatus === "generating"');
  await page.evaluate('edit({videoPrompt:"Revised"})');
  await page.waitForFunction('scene.videoPrompt === "Revised"');
  await page.evaluate('finish();job');
  await page.waitForFunction('scene.clipStatus === "failed"');
  assert.equal(await page.evaluate('writes'), 0);
  assert.match(await page.evaluate('scene.clipError'), /scene changed/i);
  await page.evaluate('edit({clipStatus:"ready",clipUrl:"good",clipStoragePath:"original"})');
  await page.waitForFunction('scene.clipStatus === "ready"');
  await page.evaluate('start();finish();job');
  assert.equal(await page.evaluate('writes'), 1);
  assert.match(await page.evaluate('toast'), /earlier clip/);
  assert.equal(await page.evaluate('scene.clipUrl'), 'good');
  assert.equal(await page.evaluate('scene.clipStatus'), 'ready');
} finally {
  await browser.close();
}
