/* global fetch, URL */
// Run against the local Storage emulator only. Exercise the iPhone wire format
// and read the same object with the browser Firebase SDK.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  connectStorageEmulator,
  getStorage,
  ref,
  list,
  getBytes,
  getMetadata,
  deleteObject,
} from 'firebase/storage';

const host = process.env.FIREBASE_STORAGE_EMULATOR_HOST;
assert.equal(host, '127.0.0.1:9299');
const projectId = 'demo-brand-rules';
const storageBucket = projectId + '.appspot.com';
const base = 'http://' + host + '/v0/b/' + storageBucket + '/o';
const key = 'library/alex/' + 'a'.repeat(64);
const app = initializeApp({ projectId, storageBucket });
const storage = getStorage(app);
connectStorageEmulator(storage, '127.0.0.1', 9299, { mockUserToken: { sub: 'alex' } });
function headers(uid) {
  if (!uid) return {};
  const encode = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
  const token =
    encode({ alg: 'none', typ: 'JWT' }) +
    '.' +
    encode({
      iss: 'https://securetoken.google.com/' + projectId,
      aud: projectId,
      auth_time: 1,
      iat: 1,
      exp: 4102444800,
      sub: uid,
      user_id: uid,
      firebase: { sign_in_provider: 'custom' },
    }) +
    '.';
  return { Authorization: 'Firebase ' + token };
}
async function upload(name, contentType, uid = 'alex', bytes = Buffer.from('sample')) {
  const start = await fetch(base + '?name=' + encodeURIComponent(name), {
    method: 'POST',
    headers: {
      ...headers(uid),
      'Content-Type': 'application/json',
      'X-Goog-Upload-Protocol': 'resumable',
      'X-Goog-Upload-Command': 'start',
      'X-Goog-Upload-Header-Content-Type': contentType,
      'X-Goog-Upload-Header-Content-Length': String(bytes.length),
    },
    body: JSON.stringify({ name, contentType, cacheControl: 'private, no-store' }),
  });
  if (!start.ok) return start.status;
  const url = start.headers.get('x-goog-upload-url');
  assert.equal(new URL(url).origin, new URL(base).origin);
  const result = await fetch(url, {
    method: 'POST',
    body: bytes,
    headers: {
      ...headers(uid),
      'Content-Type': 'application/octet-stream',
      'X-Goog-Upload-Command': 'upload, finalize',
      'X-Goog-Upload-Offset': '0',
    },
  });
  await result.text();
  return result.status;
}
test('phone transfers are private, size bounded and immutable', async (t) => {
  t.after(() => deleteApp(app));
  const name = key + '.jpg';
  const item = ref(storage, name);
  const object = base + '/' + encodeURIComponent(name);
  assert.equal((await fetch(object, { headers: headers('alex') })).status, 404);
  assert.equal(await upload(name, 'image/jpeg'), 200);
  assert.equal(await upload(name, 'image/jpeg', 'alex', Buffer.from('replacement')), 403);
  assert.equal((await getMetadata(item)).size, 6);
  assert.equal(Buffer.from(await getBytes(item)).toString(), 'sample');
  assert.equal((await list(ref(storage, 'library/alex'))).items[0].fullPath, name);
  for (const uid of ['other', null]) {
    for (const url of [object, base + '?prefix=library%2Falex%2F&delimiter=%2F']) {
      assert.ok([401, 403].includes((await fetch(url, { headers: headers(uid) })).status));
    }
    assert.ok([401, 403].includes(await upload(key + '.mov', 'video/quicktime', uid)));
    assert.ok(
      [401, 403].includes(
        (await fetch(object, { method: 'DELETE', headers: headers(uid) })).status,
      ),
    );
  }
  assert.equal(await upload(key + '.mov', 'video/mp4'), 403);
  assert.equal(await upload(key + '.mp4', 'video/mp4'), 200);
  assert.equal(await upload(key + '.mov', 'video/quicktime'), 200);
  assert.equal(await upload(key + '.html', 'text/html'), 403);
  assert.equal(await upload('library/alex/not-a-key.jpg', 'image/jpeg'), 403);
  await deleteObject(item);
  assert.equal(await upload(name, 'image/jpeg', 'alex', Buffer.alloc(10485761)), 403);
});
