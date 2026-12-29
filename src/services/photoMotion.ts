import { apiFetch } from '../firebase';
import type { ApiRequestOwner } from '../lib/apiClient';

export type PhotoOptions = {
  provider: 'Google' | 'Replicate';
  durations: number[];
  lastFrame: boolean;
};
export type PhotoRequest = {
  firstFrame: string;
  lastFrame?: string;
  provider: PhotoOptions['provider'];
  prompt: string;
  aspectRatio: '16:9' | '9:16';
  durationSeconds: number;
};
export async function photoOptions(): Promise<PhotoOptions> {
  const res = await apiFetch('/api/gemini/animation-options', { cache: 'no-store' });
  const data = await res.json();
  if (
    !['Google', 'Replicate'].includes(data?.provider) ||
    !Array.isArray(data.durations) ||
    !data.durations.length ||
    !data.durations.every(
      (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 5 && n <= 8,
    ) ||
    typeof data.lastFrame !== 'boolean'
  )
    throw new Error('Photo animation unavailable');
  return data;
}

export async function animatePhoto(request: PhotoRequest, owner: ApiRequestOwner) {
  if (!owner.isCurrent()) throw new Error('Project changed');
  const res = await apiFetch(
    '/api/gemini/animate-video',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    },
    owner,
  );
  return res.json();
}

// Rasterize only the visible crop. The preview, including its orientation,
// uses these same bytes. The selected file never enters project storage.
export async function preparePhoto(file: File, aspectRatio: PhotoRequest['aspectRatio']) {
  if (
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  )
    throw new Error('Invalid image');
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = aspectRatio === '9:16' ? 720 : 1280;
    canvas.height = aspectRatio === '9:16' ? 1280 : 720;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx || !image.width || !image.height) throw new Error('Cannot read image');
    const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
    const w = image.width * scale,
      h = image.height * scale;
    ctx.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    for (const q of [0.9, 0.76, 0.6]) {
      const url = canvas.toDataURL('image/jpeg', q);
      const bytes = url.split(',')[1];
      if (url.startsWith('data:image/jpeg;base64,') && bytes && bytes.length <= 1600000)
        return bytes;
    }
    throw new Error('Image too large');
  } finally {
    image.close();
  }
}
