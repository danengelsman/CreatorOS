// Photo renders never use the text endpoint. Resolve the provider before the
// client sends any images and recheck at submission in case settings changed.
export type MotionEngine = {
  provider: 'Google' | 'Replicate';
  model: string;
  durations: number[];
  first: string;
  last?: string;
  ratio?: string;
  durationString?: boolean;
};

const seconds = [5, 6, 7, 8];
export function googleMotion(model: string): MotionEngine | null {
  if (!/^veo-(2\.0|3\.0|3\.1)-(fast-)?generate-(\d+|preview)$/.test(model)) return null;
  return {
    provider: 'Google',
    model,
    durations: model.startsWith('veo-2.') ? seconds : [8],
    first: 'image',
    last: model.startsWith('veo-3.1-') ? 'lastFrame' : undefined,
  };
}

// Pin a prediction to the very version whose input schema we inspected.
// A reference/style image alone isn't a starting frame.
export function replicateMotion(version: any): MotionEngine | null {
  const input = version?.openapi_schema?.components?.schemas?.Input;
  const fields = input?.properties;
  const schema = (prop: any) => {
    const type = prop?.allOf?.[0] ?? prop?.anyOf?.find((v: any) => v.type !== 'null') ?? prop;
    return type?.$ref
      ? version.openapi_schema?.components?.schemas?.[type.$ref.split('/').at(-1)]
      : type;
  };
  if (
    !fields ||
    typeof version?.id !== 'string' ||
    !version.id ||
    !fields.prompt ||
    !fields.duration
  )
    return null;
  const imageKey = (keys: string[]) =>
    keys.find(
      (k) =>
        schema(fields[k])?.type === 'string' &&
        (!schema(fields[k]).format || schema(fields[k]).format === 'uri'),
    );
  const first = imageKey([
    'first_frame',
    'first_frame_image',
    'start_image',
    'start_frame',
    'image',
  ]);
  if (!first) return null;
  const last = imageKey(['last_frame', 'last_frame_image', 'end_image', 'end_frame']);
  const d = schema(fields.duration);
  if (!d || !['integer', 'number', 'string'].includes(d.type)) return null;
  const durationString = d.type === 'string';
  if (durationString && !Array.isArray(d.enum)) return null;
  const durations = seconds.filter(
    (n) =>
      n >= (d.minimum ?? 1) &&
      n <= (d.maximum ?? 20) &&
      (!d.enum || d.enum.includes(durationString ? String(n) : n)),
  );
  const ratio = fields.aspect_ratio ? 'aspect_ratio' : undefined;
  if (
    !durations.length ||
    input.required?.some((k: string) => !['prompt', 'duration', first, ratio].includes(k))
  )
    return null;
  return {
    provider: 'Replicate',
    model: version.id,
    first,
    last,
    ratio,
    durations,
    durationString,
  };
}

export function motionOptions(engine: MotionEngine) {
  return { provider: engine.provider, durations: engine.durations, lastFrame: !!engine.last };
}

// Both clients rasterize locally to one of two sizes. Check JPEG framing and
// dimensions without decoding potentially huge untrusted pixel buffers.
function frame(value: unknown, portrait: boolean): string {
  const invalid = () => new InvalidMotion();
  if (typeof value !== 'string' || value.length > 1600000 || value.length < 32) throw invalid();
  const data = Buffer.from(value, 'base64');
  if (
    data.toString('base64') !== value ||
    data.readUInt16BE(0) !== 0xffd8 ||
    data.readUInt16BE(data.length - 2) !== 0xffd9
  )
    throw invalid();
  let dimensions = false;
  for (let at = 2; at + 4 < data.length;) {
    if (data[at] !== 255) throw invalid();
    const marker = data[at + 1],
      length = data.readUInt16BE(at + 2);
    if (length < 2 || at + 2 + length >= data.length - 2) throw invalid();
    if (marker === 0xc0 || marker === 0xc2) {
      if (
        dimensions ||
        length < 11 ||
        data.readUInt16BE(at + 5) !== (portrait ? 1280 : 720) ||
        data.readUInt16BE(at + 7) !== (portrait ? 720 : 1280)
      )
        throw invalid();
      dimensions = true;
    }
    if (marker === 0xda && dimensions && length >= 8) return value;
    at += 2 + length;
  }
  throw invalid();
}
export class InvalidMotion extends Error {}
export function motionInput(engine: MotionEngine, body: any) {
  if (
    body?.provider !== engine.provider ||
    !engine.durations.includes(body.durationSeconds) ||
    !['9:16', '16:9'].includes(body.aspectRatio) ||
    typeof body.prompt !== 'string' ||
    !body.prompt.trim() ||
    body.prompt.length > 1500 ||
    (body.lastFrame !== undefined && !engine.last)
  )
    throw new InvalidMotion();
  const { aspectRatio, durationSeconds } = body;
  const prompt = body.prompt.trim();
  const first = frame(body.firstFrame, aspectRatio === '9:16');
  const last =
    body.lastFrame === undefined ? undefined : frame(body.lastFrame, aspectRatio === '9:16');
  if (engine.provider === 'Google') {
    const image = (imageBytes: string) => ({ imageBytes, mimeType: 'image/jpeg' });
    return {
      model: engine.model,
      prompt,
      image: image(first),
      config: {
        aspectRatio,
        durationSeconds,
        numberOfVideos: 1,
        ...(last ? { lastFrame: image(last) } : {}),
      },
    };
  }
  const uri = (v: string) => 'data:image/jpeg;base64,' + v;
  return {
    prompt,
    duration: engine.durationString ? String(durationSeconds) : durationSeconds,
    [engine.first]: uri(first),
    ...(engine.ratio ? { [engine.ratio]: aspectRatio } : {}),
    ...(last && engine.last ? { [engine.last]: uri(last) } : {}),
  };
}
