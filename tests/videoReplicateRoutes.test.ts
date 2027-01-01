// Video routes — Replicate prediction creation (generate-video / assemble-video).
//
// Regression coverage for the production Generate Clip 404: the routes used
// to create predictions through POST /v1/models/{owner}/{name}/predictions,
// which Replicate only accepts for OFFICIAL models. They now resolve the
// model's latest version and create through POST /v1/predictions.
//
// Same harness as tests/serverAuth.test.ts: the real Express app on an
// ephemeral port, firebase-admin fully mocked, the server Firestore module
// stubbed. The only network the handlers can reach is Replicate, and global
// fetch is stubbed for api.replicate.com URLs — every other URL (the test
// client talking to 127.0.0.1) passes through to the real fetch.
import { afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

// --- Hoisted mock state (vi.mock factories are hoisted above these imports) ---
const adminState = vi.hoisted(() => ({
  verifyIdToken: vi.fn(),
  verifySessionCookie: vi.fn(),
  createSessionCookie: vi.fn(),
  revokeRefreshTokens: vi.fn(),
}));

const fsState = vi.hoisted(() => ({
  quotaDoc: null as Record<string, unknown> | null,
  quotaFail: false,
  queue: Promise.resolve() as Promise<unknown>,
  listIntegrations: vi.fn(),
}));

vi.mock('firebase-admin', () => ({
  default: {
    apps: [{ name: 'mock-admin-app' }],
    initializeApp: vi.fn(),
    credential: { cert: vi.fn(() => ({ mocked: 'credential' })) },
    auth: () => ({
      verifyIdToken: adminState.verifyIdToken,
      verifySessionCookie: adminState.verifySessionCookie,
      createSessionCookie: adminState.createSessionCookie,
      revokeRefreshTokens: adminState.revokeRefreshTokens,
    }),
    firestore: () => ({}),
  },
}));

vi.mock('../src/server/firestore.ts', () => {
  const fakeFirestore = {
    collection: () => ({
      doc: () => ({
        get: async () => {
          if (fsState.quotaFail) throw new Error('firestore unavailable');
          return fsState.quotaDoc
            ? { exists: true, data: () => fsState.quotaDoc }
            : { exists: false, data: () => null };
        },
      }),
    }),
    runTransaction: (fn: (tx: unknown) => Promise<unknown>) => {
      const commit = (data: Record<string, unknown>) => {
        fsState.quotaDoc = data;
      };
      const next = fsState.queue.then(() =>
        fn({
          get: async () => {
            if (fsState.quotaFail) throw new Error('Ledger offline');
            return { exists: !!fsState.quotaDoc, data: () => fsState.quotaDoc };
          },
          set: (_: unknown, data: Record<string, unknown>) => commit(data),
          update: (_: unknown, data: Record<string, unknown>) => commit(data),
        }),
      );
      fsState.queue = next.catch(() => undefined);
      return next;
    },
  };
  return {
    serverFirestore: () => fakeFirestore,
    projectsFirestore: () => fakeFirestore,
    getIntegration: vi.fn(async () => null),
    listIntegrations: fsState.listIntegrations,
    upsertIntegration: vi.fn(async () => ({})),
    updateIntegrationFields: vi.fn(async () => ({})),
    firestorePing: vi.fn(async () => ({ ok: true })),
    INTEGRATIONS_COLLECTION: 'integrations',
  };
});

// --- Boot env BEFORE importing server.ts (fail-fast credential check) ---
// Obviously-fake test dummies only; no real secret ever appears in this file.
// Production parity for the video routes: a Replicate token is set, and no
// VIDEO_PROVIDER / GOOGLE_VIDEO_MODEL / REPLICATE_VIDEO_MODEL — so
// generate-video takes the Replicate path with its default model.
process.env.VERCEL = '1'; // module bottom-guard skips auto startServer/listen
process.env.GEMINI_API_KEY = 'test-only-gemini-key';
process.env.APP_URL = 'http://localhost:3000';
process.env.FIREBASE_SERVICE_ACCOUNT = Buffer.from(
  JSON.stringify({ project_id: 'test-project' }),
).toString('base64');
process.env.TOKEN_ENCRYPTION_KEY = 'a'.repeat(64); // 32-byte hex dummy
process.env.OAUTH_STATE_SECRET = 'test-only-oauth-secret';
process.env.DAILY_AI_BUDGET_TOKENS = '250000';
process.env.REPLICATE_API_TOKEN = 'test-only-replicate-token';
delete process.env.VIDEO_PROVIDER;
delete process.env.GOOGLE_VIDEO_MODEL;
delete process.env.GEMINI_VIDEO_MODEL;
delete process.env.REPLICATE_VIDEO_MODEL;

adminState.verifyIdToken.mockImplementation(async (token: string) => {
  if (typeof token === 'string' && token.startsWith('valid.')) {
    return { uid: token.slice('valid.'.length), aud: 'test-project', sub: token };
  }
  throw new Error('Firebase ID token could not be decoded');
});
adminState.verifySessionCookie.mockImplementation(async () => {
  throw new Error('Session cookie has been revoked');
});
adminState.createSessionCookie.mockImplementation(async () => 'unused');
adminState.revokeRefreshTokens.mockImplementation(async () => undefined);

// --- Replicate fetch stub ----------------------------------------------------
interface RepCall {
  url: string;
  method: string;
  body: any;
}

const googleRender = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateVideos: googleRender };
  },
}));

const rep = {
  schema: undefined as any,
  calls: [] as RepCall[],
  versions: {} as Record<string, string>,
  modelGetStatus: 200,
  createStatus: 201,
  createErrorDetail: 'provider exploded',
  predictionId: 'pred-1',
};

const realFetch = globalThis.fetch;
const videoOrigin = 'https://replicate.delivery/sample.mp4';
const media = vi.fn<() => Response>();

function repResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function fetchStub(input: any, init?: any): Promise<Response> {
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  if (url === videoOrigin) return media();
  if (!url.startsWith('https://api.replicate.com/')) {
    return realFetch(input, init);
  }
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const body = init?.body ? JSON.parse(String(init.body)) : undefined;
  rep.calls.push({ url, method, body });

  const modelMatch = url.match(/^https:\/\/api\.replicate\.com\/v1\/models\/(.+)$/);
  if (method === 'GET' && modelMatch) {
    if (rep.modelGetStatus !== 200) {
      return repResponse(rep.modelGetStatus, { detail: 'model lookup failed' });
    }
    const version = rep.versions[decodeURIComponent(modelMatch[1])];
    if (!version) return repResponse(404, { detail: 'Not found.' });
    return repResponse(200, { latest_version: { id: version, openapi_schema: rep.schema } });
  }
  if (method === 'POST' && url === 'https://api.replicate.com/v1/predictions') {
    if (rep.createStatus < 200 || rep.createStatus >= 300) {
      return repResponse(rep.createStatus, { detail: rep.createErrorDetail });
    }
    return repResponse(201, { id: rep.predictionId, status: 'starting' });
  }
  return repResponse(404, { detail: `unstubbed replicate call: ${method} ${url}` });
}

// --- App boot ----------------------------------------------------------------
let server: Server;
let baseUrl: string;

async function postJson(path: string, body: unknown, token?: string): Promise<Response> {
  return realFetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

beforeAll(async () => {
  globalThis.fetch = fetchStub as typeof fetch;
  const serverModule = await import('../server.ts');
  const app = await serverModule.getApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);

afterAll(async () => {
  globalThis.fetch = realFetch;
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    (server as any).closeAllConnections?.();
  }
}, 30_000);

afterEach(() => {
  fsState.quotaDoc = null;
  fsState.quotaFail = false;
  media.mockReset();
  delete process.env.GOOGLE_VIDEO_MODEL;
  rep.schema = undefined;
  googleRender.mockReset();
  rep.calls = [];
  rep.versions = {};
  rep.modelGetStatus = 200;
  rep.createStatus = 201;
  rep.createErrorDetail = 'provider exploded';
  rep.predictionId = 'pred-1';
  delete process.env.REPLICATE_VIDEO_MODEL;
});

describe('POST /api/gemini/generate-video (Replicate path)', () => {
  it('resolves the latest version, then creates via POST /v1/predictions', async () => {
    rep.versions = { 'prunaai/p-video': 'ver-p-video-1' };
    rep.predictionId = 'pred-gen-1';

    const res = await postJson(
      '/api/gemini/generate-video',
      { prompt: 'a tidy creator desk', aspectRatio: '16:9', durationSeconds: 7 },
      'valid.gen-user-1',
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      done: false,
      provider: 'replicate',
      operationName: 'replicate:pred-gen-1',
      renderStatus: 'starting',
    });

    expect(rep.calls).toHaveLength(2);
    expect(rep.calls[0]).toMatchObject({
      method: 'GET',
      url: 'https://api.replicate.com/v1/models/prunaai/p-video',
    });
    expect(rep.calls[1].method).toBe('POST');
    expect(rep.calls[1].url).toBe('https://api.replicate.com/v1/predictions');
    expect(rep.calls[1].body).toEqual({
      version: 'ver-p-video-1',
      input: {
        prompt: 'a tidy creator desk',
        aspect_ratio: '16:9',
        resolution: '720p',
        duration: 7,
        fps: 24,
      },
    });
  });

  it('caches the resolved version — a second create does not re-look-up the model', async () => {
    rep.versions = { 'prunaai/p-video': 'ver-p-video-1' };
    rep.predictionId = 'pred-gen-2';

    const res = await postJson(
      '/api/gemini/generate-video',
      { prompt: 'second clip', aspectRatio: '9:16', durationSeconds: 5 },
      'valid.gen-user-2',
    );

    expect(res.status).toBe(200);
    expect(rep.calls).toHaveLength(1);
    expect(rep.calls[0].method).toBe('POST');
    expect(rep.calls[0].body.version).toBe('ver-p-video-1');
    expect(rep.calls[0].body.input.aspect_ratio).toBe('9:16');
  });

  it("uses a pinned 'owner/name:version' REPLICATE_VIDEO_MODEL directly, with no lookup", async () => {
    process.env.REPLICATE_VIDEO_MODEL = 'acme/thing:deadbeefcafe';
    rep.predictionId = 'pred-gen-3';

    const res = await postJson(
      '/api/gemini/generate-video',
      { prompt: 'pinned model clip', aspectRatio: '16:9', durationSeconds: 7 },
      'valid.gen-user-3',
    );

    expect(res.status).toBe(200);
    expect(rep.calls).toHaveLength(1);
    expect(rep.calls[0].url).toBe('https://api.replicate.com/v1/predictions');
    expect(rep.calls[0].body.version).toBe('deadbeefcafe');
    // Non-p-video models keep the wan-style input mapping.
    expect(rep.calls[0].body.input).toMatchObject({ num_frames: 113, resolution: '480p' });
  });

  it('falls back to the bare owner/name identifier when the model lookup fails', async () => {
    process.env.REPLICATE_VIDEO_MODEL = 'acme/official-ish';
    rep.modelGetStatus = 404;
    rep.predictionId = 'pred-gen-4';

    const res = await postJson(
      '/api/gemini/generate-video',
      { prompt: 'fallback clip', aspectRatio: '16:9', durationSeconds: 5 },
      'valid.gen-user-4',
    );

    expect(res.status).toBe(200);
    const post = rep.calls.find((c) => c.method === 'POST');
    expect(post?.url).toBe('https://api.replicate.com/v1/predictions');
    expect(post?.body.version).toBe('acme/official-ish');
  });

  it("surfaces the provider's real status and body when creation fails", async () => {
    rep.createStatus = 404;
    rep.createErrorDetail = 'The requested resource could not be found.';

    const res = await postJson(
      '/api/gemini/generate-video',
      { prompt: 'doomed clip', aspectRatio: '16:9', durationSeconds: 5 },
      'valid.gen-user-5',
    );

    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toContain('Render provider error (404)');
    expect(body.error).toContain('could not be found');
  });
});

describe('POST /api/gemini/assemble-video (Replicate path)', () => {
  it('creates the ffmpeg prediction via version lookup + POST /v1/predictions', async () => {
    rep.versions = { 'fofr/smart-ffmpeg': 'ver-ffmpeg-1' };
    rep.predictionId = 'pred-asm-1';
    const clipUrls = [
      'https://firebasestorage.googleapis.com/v0/b/test/o/clip1.mp4',
      'https://firebasestorage.googleapis.com/v0/b/test/o/clip2.mp4',
    ];

    const res = await postJson('/api/gemini/assemble-video', { clipUrls }, 'valid.asm-user-1');

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      done: false,
      provider: 'replicate',
      operationName: 'replicate:pred-asm-1',
      renderStatus: 'starting',
    });

    expect(rep.calls).toHaveLength(2);
    expect(rep.calls[0]).toMatchObject({
      method: 'GET',
      url: 'https://api.replicate.com/v1/models/fofr/smart-ffmpeg',
    });
    expect(rep.calls[1].method).toBe('POST');
    expect(rep.calls[1].url).toBe('https://api.replicate.com/v1/predictions');
    expect(rep.calls[1].body.version).toBe('ver-ffmpeg-1');
    expect(rep.calls[1].body.input.files).toEqual(clipUrls);
    expect(rep.calls[1].body.input.max_attempts).toBe(3);
    expect(rep.calls[1].body.input.prompt).toContain('Concatenate the input videos');
  });
});

// Minimal marker fixtures for the JPEG header checks. The browser test
// separately exercises real JPEG encoding, crops and submission.
function sampleFrame(pixel: number) {
  return Buffer.from([
    255,
    216,
    255,
    192,
    0,
    11,
    8,
    2,
    208,
    5,
    0,
    1,
    1,
    17,
    0,
    255,
    218,
    0,
    8,
    1,
    1,
    0,
    0,
    63,
    0,
    pixel,
    255,
    217,
  ]).toString('base64');
}
const photoBody = {
  provider: 'Replicate',
  prompt: 'Orbit',
  aspectRatio: '16:9',
  durationSeconds: 8,
  firstFrame: sampleFrame(1),
};
const photoPath = '/api/gemini/animate-video';
const optionsPath = '/api/gemini/animation-options';
function setupModel() {
  rep.versions = { 'prunaai/p-video': 'verified-version' };
  rep.schema = {
    components: {
      schemas: {
        Input: {
          properties: {
            image: { type: 'string', format: 'uri' },
            prompt: { type: 'string' },
            duration: { type: 'integer', minimum: 1, maximum: 8 },
            aspect_ratio: { type: 'string' },
          },
        },
      },
    },
  };
}
describe('photo animation', () => {
  it('requires authentication before provider lookup or submission', async () => {
    expect((await postJson(photoPath, photoBody)).status).toBe(401);
    expect((await realFetch(baseUrl + optionsPath)).status).toBe(401);
    expect(rep.calls).toEqual([]);
  });
  it('blocks photo animation before submission when the allowance is too low', async () => {
    setupModel();
    fsState.quotaDoc = { usedToday: 240000 };
    const res = await postJson(photoPath, photoBody, 'valid.photo-budget');
    expect(res.status).toBe(429);
    expect(rep.calls.filter((call) => call.method === 'POST')).toEqual([]);
    expect(fsState.quotaDoc.usedToday).toBe(240000);
  });
  it('submits the exact first frame to the checked model version', async () => {
    setupModel();
    const options = await realFetch(baseUrl + optionsPath, {
      headers: { Authorization: 'Bearer valid.photo' },
    });
    expect(await options.json()).toEqual({
      provider: 'Replicate',
      lastFrame: false,
      durations: [5, 6, 7, 8],
    });
    const res = await postJson(photoPath, photoBody, 'valid.photo');
    expect(res.status).toBe(200);
    expect(rep.calls.filter((c) => c.method === 'POST').map((c) => c.body)).toEqual([
      {
        version: 'verified-version',
        input: {
          image: 'data:image/jpeg;base64,' + photoBody.firstFrame,
          prompt: 'Orbit',
          duration: 8,
          aspect_ratio: '16:9',
        },
      },
    ]);
  });
  it('uses supported end images and schema-specific durations', async () => {
    setupModel();
    const fields = rep.schema.components.schemas.Input.properties;
    fields.last_frame = { anyOf: [{ type: 'string', format: 'uri' }, { type: 'null' }] };
    fields.duration = { type: 'string', enum: ['8'] };
    const res = await postJson(
      photoPath,
      { ...photoBody, lastFrame: sampleFrame(2) },
      'valid.last',
    );
    expect(res.status).toBe(200);
    expect(rep.calls.at(-1)?.body.input).toMatchObject({
      last_frame: 'data:image/jpeg;base64,' + sampleFrame(2),
      duration: '8',
    });
  });
  it('sends first and last frames to Veo on the correct SDK fields', async () => {
    process.env.GOOGLE_VIDEO_MODEL = 'veo-3.1-generate-preview';
    googleRender.mockResolvedValue({ name: 'op-1', done: false });
    const res = await postJson(
      photoPath,
      { ...photoBody, provider: 'Google', lastFrame: sampleFrame(2) },
      'valid.google',
    );
    expect(await res.json()).toMatchObject({ operationName: 'veo:op-1', done: false });
    expect(googleRender).toHaveBeenCalledWith({
      model: process.env.GOOGLE_VIDEO_MODEL,
      prompt: 'Orbit',
      image: { imageBytes: sampleFrame(1), mimeType: 'image/jpeg' },
      config: {
        durationSeconds: 8,
        aspectRatio: '16:9',
        numberOfVideos: 1,
        lastFrame: { imageBytes: sampleFrame(2), mimeType: 'image/jpeg' },
      },
    });
    expect(rep.calls).toEqual([]);
  });
  it('rejects unsupported schemas without starting a text job', async () => {
    rep.versions = { 'prunaai/p-video': 'unverified' };
    expect((await postJson(photoPath, photoBody, 'valid.unknown')).status).toBe(422);
    expect((await postJson('/api/gemini/generate-video', photoBody, 'valid.old')).status).toBe(400);
    expect(rep.calls.filter((c) => c.method === 'POST')).toEqual([]);
  });
  it.each([
    { aspectRatio: '9:16' },
    { provider: 'Google' },
    { lastFrame: sampleFrame(1) },
    { firstFrame: 'https://example.invalid/test.jpg' },
    { firstFrame: undefined },
    { durationSeconds: 9 },
    { prompt: '   ' },
    { firstFrame: 'a'.repeat(1600001) },
  ])('rejects invalid inputs before submission %#', async (patch) => {
    setupModel();
    const res = await postJson(
      photoPath,
      { ...photoBody, ...patch },
      'valid.bad-' + Object.keys(patch)[0] + String(Object.values(patch)[0]).length,
    );
    expect(res.status).toBe(400);
    expect(rep.calls.filter((c) => c.method === 'POST')).toEqual([]);
  });
  it('never echoes upstream photo data on provider failure', async () => {
    setupModel();
    rep.createStatus = 422;
    rep.createErrorDetail = photoBody.firstFrame;
    const res = await postJson(photoPath, photoBody, 'valid.sensitive');
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain(photoBody.firstFrame);
    expect(rep.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
  });
});

describe('video safety', () => {
  const route = '/api/gemini/generate-video';
  const download = '/api/gemini/video-download';
  const gen = (uid: string) => postJson(route, { prompt: 'Mountain sunrise' }, 'valid.' + uid);
  const clip = Buffer.from(
    '000000106674797069736f6d00000000000000106d6f6f76000000086d766864000000096d64617401',
    'hex',
  );
  const headers = { 'Content-Type': 'video/mp4' };
  it('stops a render before provider contact when less than one estimate remains', async () => {
    fsState.quotaDoc = { usedToday: 240000 };
    const res = await gen('nearly-empty');
    expect(res.status).toBe(429);
    expect(rep.calls).toEqual([]);
    expect(fsState.quotaDoc.usedToday).toBe(240000);
  });
  it('reserves one last slot across concurrent calls and permits recovery at zero', async () => {
    fsState.quotaDoc = { usedToday: 190000 };
    const responses = await Promise.all([gen('race'), gen('race')]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 429]);
    expect(rep.calls.filter((c) => c.method === 'POST')).toHaveLength(1);
    expect(fsState.quotaDoc.usedToday).toBe(250000);
    media.mockImplementation(() => new Response(clip, { headers }));
    const recovered = await postJson(download, { uri: videoOrigin }, 'valid.race');
    expect(recovered.status).toBe(200);
    expect(Buffer.from(await recovered.arrayBuffer())).toEqual(clip);
    expect(fsState.quotaDoc.usedToday).toBe(250000);
  });
  it('applies the smaller allowance to assembly', async () => {
    fsState.quotaDoc = { usedToday: 230000 };
    const make = () =>
      postJson(
        '/api/gemini/assemble-video',
        { clipUrls: ['a', 'b'].map((s) => 'https://firebasestorage.googleapis.com/' + s) },
        'valid.assemble-limit',
      );
    expect((await make()).status).toBe(200);
    expect((await make()).status).toBe(429);
    expect(fsState.quotaDoc.usedToday).toBe(250000);
  });
  it('does not call the provider if the quota transaction fails', async () => {
    fsState.quotaFail = true;
    expect((await gen('offline')).status).toBe(429);
    expect(rep.calls).toEqual([]);
  });
  it('releases a rejected request but retains the estimate on an ambiguous failure', async () => {
    rep.createStatus = 422;
    expect((await gen('rejected')).status).toBeGreaterThanOrEqual(400);
    expect(fsState.quotaDoc?.usedToday).toBe(0);
    rep.createStatus = 503;
    expect((await gen('rejected')).status).toBeGreaterThanOrEqual(400);
    expect(fsState.quotaDoc?.usedToday).toBe(60000);
  });
  it.each([
    ['upstream outage', () => new Response('Unavailable', { status: 503 })],
    ['forbidden', () => new Response('Not allowed', { status: 403 })],
    ['wrong type', () => new Response(clip, { headers: { 'Content-Type': 'text/plain' } })],
    ['disguised error', () => new Response('Unavailable', { headers })],
    ['partial', () => new Response(clip, { status: 206, headers })],
    ['empty', () => new Response(null, { headers })],
    ['truncated', () => new Response(clip.subarray(0, -1), { headers })],
    [
      'too large',
      () => new Response(clip, { headers: { ...headers, 'Content-Length': '90000000' } }),
    ],
    [
      'length mismatch',
      () => new Response(clip, { headers: { ...headers, 'Content-Length': '42' } }),
    ],
    [
      'interrupted',
      () =>
        new Response(
          new ReadableStream({
            start(c) {
              c.error(new Error('interrupted'));
            },
          }),
          { headers },
        ),
    ],
  ] as const)('rejects %s before sending any MP4 bytes', async (_, make) => {
    media.mockImplementation(make);
    const response = await postJson(
      download,
      { uri: videoOrigin },
      'valid.download-' + _.replaceAll(' ', '-'),
    );
    expect(response.status).toBe(502);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(fsState.quotaDoc).toBeNull();
  });
});
