import { beforeEach, describe, expect, it, vi } from 'vitest';

const stubs = vi.hoisted(() => ({
  auth: { currentUser: { uid: 'alex' } },
  read: vi.fn(),
  blob: vi.fn(),
  remove: vi.fn(),
  list: vi.fn(),
}));
vi.mock('../src/firebase', () => ({ auth: stubs.auth, storage: {} }));
vi.mock('firebase/storage', () => ({
  ref: (_storage: unknown, path: string) => path,
  getBlob: stubs.blob,
  getMetadata: stubs.read,
  deleteObject: stubs.remove,
  list: stubs.list,
}));
import {
  openPhoneAsset,
  parsePhoneAsset,
  phonePage,
  removePhoneAsset,
} from '../src/services/phoneMedia';

const data = new Blob(['abc']);
const path = 'library/alex/ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad.mp4';
const meta = {
  fullPath: path,
  size: 3,
  contentType: 'video/mp4',
  generation: '42',
  timeCreated: '2026-01-01T01:00:00Z',
};
describe('iPhone uploads', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubs.auth.currentUser.uid = 'alex';
    stubs.read.mockResolvedValue(meta);
    stubs.blob.mockResolvedValue(data);
  });
  it('lists one page of metadata with no media downloads', async () => {
    stubs.list.mockResolvedValue({
      items: [{ parent: { fullPath: 'library/alex' } }],
      nextPageToken: 'more',
    });
    const page = await phonePage('alex');
    expect(page.next).toBe('more');
    expect(page.files[0].size).toBe(3);
    expect(stubs.blob).not.toHaveBeenCalled();
  });
  it('enforces content type, path, owner and size', () => {
    for (const changes of [
      { size: 0 },
      { size: 80 * 1024 * 1024 + 1 },
      { contentType: 'image/jpeg' },
      { fullPath: path.replace('alex', 'other') },
      { fullPath: path.replace('alex', 'alex/nested') },
    ]) {
      expect(() => parsePhoneAsset('alex', { ...meta, ...changes })).toThrow();
    }
  });
  it('validates bytes before opening and rejects mismatched data', async () => {
    const file = parsePhoneAsset('alex', meta);
    expect(await (await openPhoneAsset('alex', file)).text()).toBe('abc');
    stubs.blob.mockResolvedValue(new Blob(['xyz']));
    await expect(openPhoneAsset('alex', file)).rejects.toThrow('File changed');
  });
  it('stops when the account changes during a download', async () => {
    const file = parsePhoneAsset('alex', meta);
    stubs.blob.mockImplementationOnce(async () => {
      stubs.auth.currentUser.uid = 'bob';
      return data;
    });
    await expect(openPhoneAsset('alex', file)).rejects.toThrow('Account changed');
    await expect(removePhoneAsset('alex', file)).rejects.toThrow('Account changed');
    expect(stubs.remove).not.toHaveBeenCalled();
  });
  it('requires a fresh reference before deleting an online copy', async () => {
    const file = parsePhoneAsset('alex', meta);
    stubs.read.mockResolvedValueOnce({ ...meta, generation: '43' });
    await expect(removePhoneAsset('alex', file)).rejects.toThrow();
    expect(stubs.remove).not.toHaveBeenCalled();
    await removePhoneAsset('alex', file);
    expect(stubs.remove).toHaveBeenCalledWith(path);
  });
});
