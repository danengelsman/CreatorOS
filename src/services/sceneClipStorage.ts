import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';
import { verifyPlayback } from '../lib/renderVideo';
import { sceneClipStoragePath, finalVideoStoragePath } from '../components/studio/storyboard';

// The old path remains readable even if uploading, getting a URL or saving
// the project fails. Never delete a previous version from a client callback.
async function saveVersion(base: string, blob: Blob, current: () => boolean) {
  await verifyPlayback(blob);
  if (!current()) throw new Error('The active project changed.');
  const storagePath = base.slice(0, -4) + '.' + crypto.randomUUID() + '.mp4';
  const object = ref(storage, storagePath);
  await uploadBytes(object, blob, { contentType: 'video/mp4' });
  if (!current()) throw new Error('The active project changed.');
  return { storagePath, url: await getDownloadURL(object) };
}

export function uploadSceneClip(
  uid: string,
  projectId: string,
  sceneId: string,
  blob: Blob,
  current: () => boolean,
) {
  return saveVersion(sceneClipStoragePath(uid, projectId, sceneId), blob, current);
}

export function uploadFinalVideo(
  uid: string,
  projectId: string,
  blob: Blob,
  current: () => boolean,
) {
  return saveVersion(finalVideoStoragePath(uid, projectId), blob, current);
}
