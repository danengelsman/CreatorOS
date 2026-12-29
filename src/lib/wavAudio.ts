// Helpers for turning Gemini TTS inlineData (raw 24kHz 16-bit mono signed PCM,
// typically `audio/L16;codec=pcm;rate=24000`) into standard RIFF/WAVE bytes
// playable by `<audio>` elements across browsers, plus clean text prep for
// script narration previews.

export const DEFAULT_TTS_SAMPLE_RATE = 24_000;
export const MAX_VOICEOVER_PREVIEW_CHARS = 1_200;

/** Decode a base64 string into a Uint8Array in both browser and Node runtimes. */
export function decodeBase64Bytes(base64: string): Uint8Array {
  const cleaned = base64.replace(/\s+/g, '');
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(cleaned, 'base64');
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/** Parse `rate=24000` out of a MIME type like `audio/L16;codec=pcm;rate=24000`. */
export function parsePcmSampleRate(
  mimeType?: string | null,
  fallback: number = DEFAULT_TTS_SAMPLE_RATE,
): number {
  if (!mimeType) return fallback;
  const match = mimeType.match(/rate=(\d{3,6})/i);
  if (!match) return fallback;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed >= 8_000 && parsed <= 96_000 ? parsed : fallback;
}

function hasRiffWaveHeader(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x41 && // A
    bytes[10] === 0x56 && // V
    bytes[11] === 0x45 // E
  );
}

function isContainerAudioMime(mimeType?: string | null): boolean {
  if (!mimeType) return false;
  const lower = mimeType.toLowerCase();
  return (
    lower.startsWith('audio/mpeg') ||
    lower.startsWith('audio/mp3') ||
    lower.startsWith('audio/ogg') ||
    lower.startsWith('audio/webm') ||
    lower.startsWith('audio/mp4')
  );
}

/**
 * Wrap raw 16-bit little-endian mono PCM samples in a 44-byte RIFF/WAVE header.
 */
export function wrapPcm16MonoInWav(
  pcmBytes: Uint8Array,
  sampleRate: number = DEFAULT_TTS_SAMPLE_RATE,
): Uint8Array {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  // Align to even byte count for 16-bit samples.
  const dataLength = pcmBytes.byteLength - (pcmBytes.byteLength % 2);

  const wav = new Uint8Array(44 + dataLength);
  const view = new DataView(wav.buffer);

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i++) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (linear PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataLength, true);

  wav.set(pcmBytes.subarray(0, dataLength), 44);
  return wav;
}

/**
 * Convert base64 audio returned by Gemini TTS into browser-playable audio bytes.
 * Passes container formats (existing RIFF WAV, MP3, OGG, WebM) through unchanged,
 * and wraps raw 16-bit PCM (`audio/L16` / `audio/pcm` / headerless bytes) in WAV.
 */
export function pcmBase64ToWavBytes(
  base64Audio: string,
  mimeType?: string | null,
): { bytes: Uint8Array; mimeType: string } {
  if (!base64Audio || !base64Audio.trim()) {
    throw new Error('No audio data was returned for voiceover preview.');
  }
  const rawBytes = decodeBase64Bytes(base64Audio);
  if (rawBytes.byteLength === 0) {
    throw new Error('No audio data was returned for voiceover preview.');
  }
  if (hasRiffWaveHeader(rawBytes)) {
    return { bytes: rawBytes, mimeType: 'audio/wav' };
  }
  if (isContainerAudioMime(mimeType)) {
    return { bytes: rawBytes, mimeType: mimeType!.split(';')[0].trim() };
  }
  const sampleRate = parsePcmSampleRate(mimeType, DEFAULT_TTS_SAMPLE_RATE);
  return {
    bytes: wrapPcm16MonoInWav(rawBytes, sampleRate),
    mimeType: 'audio/wav',
  };
}

/**
 * Clean script text for spoken narration preview: strips bracketed timecodes
 * like `[0:00 - 0:05]` and markdown stage labels, then caps length cleanly on
 * a word boundary so previews generate quickly.
 */
export function prepareVoiceoverPreviewText(
  raw: string,
  maxChars: number = MAX_VOICEOVER_PREVIEW_CHARS,
): { text: string; truncated: boolean } {
  const stripped = raw
    .replace(/\[\s*\d{1,2}:\d{2}(?:\s*[-–—]\s*\d{1,2}:\d{2})?\s*\]/g, ' ')
    .replace(/^[#>*\-\s]+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (stripped.length <= maxChars) {
    return { text: stripped, truncated: false };
  }
  const slice = stripped.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(' ');
  const clean = (lastSpace > maxChars * 0.6 ? slice.slice(0, lastSpace) : slice).trim();
  return { text: `${clean}…`, truncated: true };
}
