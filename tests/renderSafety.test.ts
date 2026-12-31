import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkMp4, maxVideoBytes } from '../src/lib/renderVideo';
import { uploadSceneClip, uploadFinalVideo } from '../src/services/sceneClipStorage';
const stub = vi.hoisted(() => ({ put: vi.fn(), verify: vi.fn(), url: vi.fn() }));
vi.mock('../src/firebase', () => ({ storage: {} }));
vi.mock('firebase/storage', () => ({
  uploadBytes: stub.put,
  getDownloadURL: stub.url,
  ref: (_: unknown, path: string) => path,
}));
vi.mock('../src/lib/renderVideo', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../src/lib/renderVideo')>()),
  verifyPlayback: stub.verify,
}));

describe('render replacement', () => {
  const sample = new Blob(['fixture'], { type: 'video/mp4' });
  const current = () => true;
  beforeEach(() => {
    vi.clearAllMocks();
    stub.url.mockResolvedValue('https://example.invalid/video');
  });
  it('uses a new object each time without changing legacy clips or an earlier version', async () => {
    const scene = () => uploadSceneClip('alex', 'p', 'scene-1', sample, current);
    const final = () => uploadFinalVideo('alex', 'p', sample, current);
    const paths = (await Promise.all([scene(), scene(), final(), final()])).map(
      (r) => r.storagePath,
    );
    expect(new Set(paths).size).toBe(4);
    for (const path of paths)
      expect(path).toMatch(
        /^videos\/alex\/p\/(scene-1|final)\.[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.mp4$/,
      );
  });
  it('does not write undecodable media or after switching projects', async () => {
    stub.verify.mockRejectedValueOnce(new Error('cannot play'));
    await expect(uploadSceneClip('alex', 'p', 'scene-1', sample, current)).rejects.toThrow(
      'cannot play',
    );
    await expect(uploadFinalVideo('alex', 'p', sample, () => false)).rejects.toThrow('changed');
    expect(stub.put).not.toHaveBeenCalled();
  });
  it('does not return a replacement if the saved object is inaccessible', async () => {
    stub.url.mockRejectedValueOnce(new Error('connection interrupted'));
    await expect(uploadFinalVideo('alex', 'p', sample, current)).rejects.toThrow(
      'connection interrupted',
    );
    expect(stub.put.mock.calls[0][0]).not.toBe('videos/alex/p/final.mp4');
  });
  it('rejects invalid lengths and missing media', async () => {
    const read = async () => new Uint8Array(16);
    await expect(checkMp4(maxVideoBytes + 1, read)).rejects.toThrow();
    await expect(checkMp4(40, read)).rejects.toThrow();
  });
});
