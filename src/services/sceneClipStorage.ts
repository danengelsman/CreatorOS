import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../firebase';
import { sceneClipStoragePath, finalVideoStoragePath } from '../components/studio/storyboard';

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

/**
 * Video Studio Stage 4 — durable storage for the assembled final video.
 * The stitched MP4 is downloaded from the assembly provider and re-hosted
 * under the owner's own folder (`videos/{uid}/{projectId}/final.mp4`, the
 * same tree the storage rules grant), so the finished video survives next
 * to its scene clips instead of living on the provider's expiring CDN.
 * Re-assembling overwrites the same path with the new cut.
 */
export async function uploadFinalVideo(
  uid: string,
  projectId: string,
  blob: Blob,
): Promise<{ storagePath: string; url: string }> {
  const storagePath = finalVideoStoragePath(uid, projectId);
  const storageRef = ref(storage, storagePath);
  await uploadBytes(storageRef, blob, { contentType: blob.type || 'video/mp4' });
  const url = await getDownloadURL(storageRef);
  return { storagePath, url };
}
