// Shared ceiling with the signed iPhone downloader. Read only MP4 box headers,
// so the server can check a bounded temporary file without a second full copy.
export const maxVideoBytes = 80 * 1024 * 1024;
const invalid = () =>
  new Error('The video was incomplete or unreadable. Your earlier video is unchanged.');

export async function checkMp4(
  size: number,
  read: (offset: number, count: number) => Promise<Uint8Array>,
) {
  if (!Number.isSafeInteger(size) || size < 24 || size > maxVideoBytes) throw invalid();
  let offset = 0,
    movie = false,
    media = false;
  for (let boxes = 0; offset < size; boxes++) {
    if (boxes >= 4096 || size - offset < 8) throw invalid();
    const bytes = await read(offset, Math.min(16, size - offset));
    if (bytes.length < 8) throw invalid();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const type = String.fromCharCode(...bytes.subarray(4, 8));
    let length = view.getUint32(0);
    const header = length === 1 ? 16 : 8;
    if (length === 1) {
      if (bytes.length < 16 || view.getUint32(8) !== 0) throw invalid();
      length = view.getUint32(12);
    } else if (length === 0) length = size - offset;
    if (length < header || length > size - offset) throw invalid();
    if (!offset && (type !== 'ftyp' || length < header + 8)) throw invalid();
    if (type === 'moov' && length >= header + 8) movie = true;
    if (type === 'mdat' && length > header) media = true;
    offset += length;
  }
  if (!movie || !media) throw invalid();
}

// Metadata and a decoded first frame must be available before swapping a clip.
// Detached, muted, never played. Release the temporary blob URL on every exit.
export async function verifyPlayback(blob: Blob) {
  if (!['video/mp4', 'application/octet-stream'].includes(blob.type.split(';')[0].toLowerCase()))
    throw invalid();
  await checkMp4(
    blob.size,
    async (offset, count) => new Uint8Array(await blob.slice(offset, offset + count).arrayBuffer()),
  );
  const video = document.createElement('video');
  const url = URL.createObjectURL(blob);
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(invalid()), 20000);
      video.onloadeddata = () => {
        clearTimeout(timer);
        if (
          video.videoWidth &&
          video.videoHeight &&
          Number.isFinite(video.duration) &&
          video.duration > 0
        )
          resolve();
        else reject(invalid());
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(invalid());
      };
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.src = url;
    });
  } finally {
    video.onerror = null;
    video.onloadeddata = null;
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}
