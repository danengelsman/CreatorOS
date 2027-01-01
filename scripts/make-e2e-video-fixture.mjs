// Run with "node scripts/make-e2e-video-fixture.mjs" and FFmpeg on PATH.
// CI reads the committed MP4. VP9 works in Playwright Chromium without H.264.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

mkdirSync('e2e/fixtures', { recursive: true });
execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-f',
  'lavfi',
  '-i',
  'testsrc2=size=128x128:rate=5:duration=1',
  '-an',
  '-c:v',
  'libvpx-vp9',
  '-pix_fmt',
  'yuv420p',
  '-movflags',
  '+faststart',
  'e2e/fixtures/mock-video.mp4',
]);
