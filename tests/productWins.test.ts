import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_TTS_SAMPLE_RATE,
  parsePcmSampleRate,
  pcmBase64ToWavBytes,
  prepareVoiceoverPreviewText,
  wrapPcm16MonoInWav,
} from '../src/lib/wavAudio';
import {
  computeRenderQuotaSummary,
  formatResetCountdown,
  isQuotaTodayPayload,
} from '../src/lib/quotaSummary';
import { MODEL_OUTPUT_ERROR } from '../src/services/geminiSchemas';
import { generateReportInsights, generateSpeechWavBytes } from '../src/services/gemini';

const fb = vi.hoisted(() => ({
  apiFetch: vi.fn(),
}));

vi.mock('../src/firebase', () => fb);

const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

describe('wavAudio — Gemini TTS PCM to playable WAV conversion', () => {
  it('wraps raw 16-bit mono PCM bytes in a valid 44-byte RIFF/WAVE header', () => {
    const pcm = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06]);
    const b64 = Buffer.from(pcm).toString('base64');

    const { bytes, mimeType } = pcmBase64ToWavBytes(b64, 'audio/L16;codec=pcm;rate=24000');
    expect(mimeType).toBe('audio/wav');
    expect(bytes.byteLength).toBe(44 + 6);

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const ascii = (offset: number, len: number) =>
      String.fromCharCode(...bytes.subarray(offset, offset + len));

    expect(ascii(0, 4)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + 6);
    expect(ascii(8, 4)).toBe('WAVE');
    expect(ascii(12, 4)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(DEFAULT_TTS_SAMPLE_RATE);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(ascii(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(6);
    expect(Array.from(bytes.subarray(44))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('honors custom sample rates in the MIME type and passes existing WAV/MP3 bytes through', () => {
    expect(parsePcmSampleRate('audio/L16;rate=16000')).toBe(16_000);
    expect(parsePcmSampleRate(undefined)).toBe(24_000);

    const alreadyWav = wrapPcm16MonoInWav(new Uint8Array([10, 20, 30, 40]), 16_000);
    const passThrough = pcmBase64ToWavBytes(Buffer.from(alreadyWav).toString('base64'));
    expect(passThrough.bytes.byteLength).toBe(alreadyWav.byteLength);
    expect(passThrough.mimeType).toBe('audio/wav');

    const mp3 = new Uint8Array([0x49, 0x44, 0x33, 0x04]);
    const mp3Out = pcmBase64ToWavBytes(Buffer.from(mp3).toString('base64'), 'audio/mpeg');
    expect(mp3Out.mimeType).toBe('audio/mpeg');
    expect(mp3Out.bytes.byteLength).toBe(4);
  });

  it('strips bracketed timestamps and truncates long scripts on word boundaries', () => {
    const cleaned = prepareVoiceoverPreviewText(
      '[0:00 - 0:05] # Stop buying gear!\n[0:05-0:12] Use window light instead.',
    );
    expect(cleaned).toEqual({
      text: 'Stop buying gear! Use window light instead.',
      truncated: false,
    });

    const long = 'word '.repeat(400);
    const truncated = prepareVoiceoverPreviewText(long, 100);
    expect(truncated.truncated).toBe(true);
    expect(truncated.text.endsWith('…')).toBe(true);
    expect(truncated.text.length).toBeLessThanOrEqual(101);
  });
});

describe('quotaSummary — daily video render & assembly budget math', () => {
  it('computes clipsRemaining, assembliesRemaining, and status tiers accurately', () => {
    const plenty = computeRenderQuotaSummary({
      available: true,
      usedToday: 10_000,
      dailyBudget: 250_000,
      clipCost: 60_000,
      assembleCost: 20_000,
      retryAfterSeconds: 7_200,
    });
    expect(plenty).not.toBeNull();
    expect(plenty!.clipsRemaining).toBe(4);
    expect(plenty!.assembliesRemaining).toBe(12);
    expect(plenty!.status).toBe('plenty');
    expect(plenty!.resetHint).toBe('Resets in 2h');

    const low = computeRenderQuotaSummary({
      available: true,
      usedToday: 185_000,
      dailyBudget: 250_000,
      retryAfterSeconds: 2_700,
    });
    expect(low!.clipsRemaining).toBe(1);
    expect(low!.status).toBe('low');
    expect(low!.resetHint).toBe('Resets in 45m');

    const exhausted = computeRenderQuotaSummary({
      available: true,
      usedToday: 240_000,
      dailyBudget: 250_000,
      retryAfterSeconds: 5_400,
    });
    expect(exhausted!.clipsRemaining).toBe(0);
    expect(exhausted!.assembliesRemaining).toBe(0);
    expect(exhausted!.status).toBe('exhausted');
    expect(exhausted!.resetHint).toBe('Resets in 1h 30m');
  });

  it('returns null gracefully for empty mocked E2E objects or unavailable ledger states', () => {
    expect(isQuotaTodayPayload({})).toBe(false);
    expect(computeRenderQuotaSummary({} as any)).toBeNull();
    expect(
      computeRenderQuotaSummary({
        available: false,
        usedToday: 0,
        dailyBudget: 250_000,
        retryAfterSeconds: 3600,
      }),
    ).toBeNull();
    expect(formatResetCountdown(0)).toBe('Resets at midnight');
  });
});

describe('gemini services — generateReportInsights & generateSpeechWavBytes', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    fb.apiFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates real-metrics report insights against reportInsightsSchema', async () => {
    const valid = {
      headline: 'Strong early watch time on lighting tutorial',
      summary: 'Your 28-day watch time reached 14.2 hours across 340 views.',
      insights: [
        {
          title: 'Double down on lighting breakdowns',
          observation: '"Window Light Setup" drove 240 of your 340 views with 195s avg watch.',
          nextAction: 'Script a follow-up budget audio test in Content Studio.',
        },
      ],
    };
    fb.apiFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ text: JSON.stringify(valid) }), { status: 200 }),
    );

    const out = await generateReportInsights({
      channel: {
        views: 340,
        watchTimeHours: 14.2,
        subscribersGained: 18,
        averageViewDurationSeconds: 180,
      },
      videos: [
        {
          projectName: 'Window Light Setup',
          title: 'Window Light Setup',
          durationSeconds: 300,
          views: 240,
          averageViewDurationSeconds: 195,
        },
      ],
      production: { published: 2, scheduled: 1, drafts: 3 },
      brand: { name: 'Desk Studio', archetype: 'The Guide' },
    });

    expect(out).toEqual(valid);
    const [, reqInit] = fb.apiFetch.mock.calls[0];
    const parsedBody = JSON.parse(reqInit.body);
    expect(parsedBody.contents).toContain('Views: 340');
    expect(parsedBody.contents).toContain('Window Light Setup');

    // Malformed payload throws friendly MODEL_OUTPUT_ERROR
    fb.apiFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ text: JSON.stringify({ headline: 'missing fields' }) }), {
        status: 200,
      }),
    );
    await expect(
      generateReportInsights({
        channel: null,
        videos: [],
        production: { published: 0, scheduled: 0, drafts: 0 },
      }),
    ).rejects.toThrow(MODEL_OUTPUT_ERROR);
  });

  it('requests AUDIO modality from gemini-3.8-flash-tts and returns WAV bytes', async () => {
    const pcmBase64 = Buffer.from(new Uint8Array([1, 2, 3, 4])).toString('base64');
    fb.apiFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: 'audio/L16;codec=pcm;rate=24000',
                      data: pcmBase64,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const audio = await generateSpeechWavBytes('Welcome back to the channel!');
    expect(audio.mimeType).toBe('audio/wav');
    expect(audio.bytes.byteLength).toBe(48);

    const [, reqInit] = fb.apiFetch.mock.calls[0];
    const parsedBody = JSON.parse(reqInit.body);
    expect(parsedBody.model).toBe('gemini-3.8-flash-tts');
    expect(parsedBody.config.responseModalities).toEqual(['AUDIO']);
  });
});

describe('UI wiring — Reports AI Insights, VideoStudio quota, and Studio voiceover preview', () => {
  it('wires Reports.tsx to real 28-day YouTube metrics and generateReportInsights', () => {
    const reports = read('../src/components/Reports.tsx');
    expect(reports).toContain('/api/analytics/youtube/metrics');
    expect(reports).toContain('generateReportInsights');
    expect(reports).toContain('Connect YouTube for real performance insights');
    expect(reports).toContain('Generate AI Insights');
  });

  it('wires VideoStudio and StoryboardPanel to daily render quota and voiceover previews', () => {
    const videoStudio = read('../src/components/VideoStudio.tsx');
    const storyboard = read('../src/components/StoryboardPanel.tsx');
    const editor = read('../src/components/ContentEditorView.tsx');

    expect(videoStudio).toContain("'/api/quota/today'");
    expect(videoStudio).toContain('daily-render-quota');
    expect(storyboard).toContain('RenderQuotaBadge');
    expect(storyboard).toContain('generateSpeechWavBytes');
    expect(storyboard).toContain('Preview voiceover');
    expect(editor).toContain('generateSpeechWavBytes');
    expect(editor).toContain('Preview Voiceover');
  });
});
