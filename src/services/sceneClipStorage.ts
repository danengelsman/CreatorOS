import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';
import { sceneClipStoragePath } from '../components/studio/storyboard';

/**
 * Video Studio Stage 3 — durable storage for per-scene clips.
 *
 * The legacy single-video flow keeps finished renders in the generating
 * browser's local storage, so they never leave the device. Scene clips are
 * instead uploaded to Firebase Storage under the owner's own folder
 * (`videos/{uid}/{projectId}/{sceneId}.mp4`, the path storage.rules grants
 * to that user), and the storyboard stores the resulting path + download
 * URL so the clip survives across devices and can be stitched later.
 */
export async function uploadSceneClip(
  uid: string,
  projectId: string,
  sceneId: string,
  blob: Blob,
): Promise<{ storagePath: string; url: string }> {
  const storagePath = sceneClipStoragePath(uid, projectId, sceneId);
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, blob, { contentType: blob.type || 'video/mp4' });
  const url = await getDownloadURL(storageRef);
  return { storagePath, url };
}
