import type { Response as ExpressResponse } from 'express';
import { mkdtemp, open, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { checkMp4, maxVideoBytes } from '../lib/renderVideo';

// Finish and validate the provider response before sending any success headers.
// A storage error, timeout, rejected redirect or interrupted upstream fails closed.
export async function serveVideo(uri: string, res: ExpressResponse) {
  const abort = new AbortController();
  const stop = () => abort.abort();
  const timer = setTimeout(stop, 90000);
  res.once('close', stop);
  let directory: string | undefined;
  try {
    const host = new URL(uri).hostname;
    const google = host === 'generativelanguage.googleapis.com';
    const upstream = await fetch(uri, {
      redirect: 'error',
      signal: abort.signal,
      headers: google ? { 'x-goog-api-key': process.env.GEMINI_API_KEY! } : {},
    });
    const type = upstream.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    const length = upstream.headers.get('content-length');
    if (
      upstream.status !== 200 ||
      !upstream.body ||
      !type ||
      !['video/mp4', 'application/octet-stream'].includes(type) ||
      (length !== null &&
        (!/^\d+$/.test(length) || Number(length) > maxVideoBytes || Number(length) === 0))
    )
      throw new Error('Invalid video response');
    directory = await mkdtemp(join(tmpdir(), 'bravlo-'));
    const file = await open(join(directory, 'render.mp4'), 'wx+', 0o600);
    try {
      let size = 0;
      const reader = upstream.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > maxVideoBytes) throw new Error('Video too large');
          await file.writeFile(value);
        }
      } finally {
        reader.releaseLock();
      }
      if (length !== null && Number(length) !== size) throw new Error('Truncated video');
      await checkMp4(size, async (offset, count) => {
        const buffer = Buffer.alloc(count);
        const { bytesRead } = await file.read(buffer, 0, count, offset);
        return buffer.subarray(0, bytesRead);
      });
      clearTimeout(timer);
      if (res.destroyed) return;
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader('Content-Length', size);
      await pipeline(file.createReadStream({ start: 0, autoClose: false }), res);
    } finally {
      await file.close();
    }
  } catch {
    if (!res.headersSent && !res.destroyed) {
      res.removeHeader('Content-Length');
      res
        .status(502)
        .type('application/json')
        .json({ error: 'Video download failed. The provider did not return a complete MP4.' });
    } else if (!res.writableEnded) res.destroy();
  } finally {
    clearTimeout(timer);
    res.off('close', stop);
    stop();
    if (directory)
      await rm(directory, { recursive: true, force: true }).catch(() =>
        console.warn('Temporary video cleanup failed'),
      );
  }
}
