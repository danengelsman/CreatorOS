import React, { useState } from 'react';
import { Images, FilmStrip } from '@phosphor-icons/react';
import {
  photoOptions,
  preparePhoto,
  type PhotoOptions,
  type PhotoRequest,
} from '../services/photoMotion';

const moves = new Map([
  ['Slow zoom', 'Slowly zoom in on the subject.'],
  ['Orbit', 'Smooth cinematic orbit around the subject.'],
  ['Dolly forward', 'Move the camera forward with natural parallax.'],
  ['Pan left', 'Pan the camera gently to the left.'],
  ['Pan right', 'Pan the camera gently to the right.'],
  ['Drone reveal', 'Rise and pull back to reveal the surroundings.'],
  ['Custom', ''],
]);
const chip =
  'rounded-xl border border-[var(--separator)] bg-[var(--bg-tertiary)] px-3 py-2 text-xs font-semibold hover:border-[var(--accent)] disabled:opacity-50';
const selected =
  'rounded-xl border border-[var(--accent)] text-[var(--accent)] px-3 py-2 text-xs font-bold';

interface Props {
  children: React.ReactNode;
  aspectRatio: PhotoRequest['aspectRatio'];
  seconds: number;
  remaining?: number;
  replacing: boolean;
  submit: (request: PhotoRequest) => void;
}

export function PhotoAnimator({
  children,
  aspectRatio,
  seconds,
  remaining,
  replacing,
  submit,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState<PhotoOptions>();
  const [error, setError] = useState('');
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [duration, setDuration] = useState(seconds);
  const [move, setMove] = useState('Slow zoom');
  const [details, setDetails] = useState('');
  const prompt = [moves.get(move), details.trim()].filter(Boolean).join(' ');

  async function start() {
    setOpen(true);
    setBusy(true);
    setError('');
    setOptions(undefined);
    try {
      const data = await photoOptions();
      setOptions(data);
      setDuration(data.durations.includes(seconds) ? seconds : data.durations[0]);
    } catch {
      setError(
        'Photo animation is unavailable. Check your connection, daily allowance or video settings. No photo was sent.',
      );
    } finally {
      setBusy(false);
    }
  }
  async function pick(file: File, end: boolean) {
    setBusy(true);
    setError('');
    const assign = end ? setLast : setFirst;
    assign('');
    try {
      assign(await preparePhoto(file, aspectRatio));
    } catch {
      setError('Choose a readable JPEG, PNG or WebP photo under 20 MB.');
    } finally {
      setBusy(false);
    }
  }

  function frame(end: boolean) {
    const bytes = end ? last : first;
    const title = end ? 'Last frame (optional)' : 'First frame';
    return (
      <div className="min-w-0 space-y-2">
        <label className="block cursor-pointer space-y-1.5 rounded-xl border border-dashed border-[var(--separator)] p-2 focus-within:border-[var(--accent)]">
          <span className="block text-xs font-semibold">{title}</span>
          {bytes ? (
            <img
              className="mx-auto max-h-56 rounded-lg"
              src={'data:image/jpeg;base64,' + bytes}
              alt={end ? 'Ending crop' : 'Starting crop'}
            />
          ) : (
            <span className="flex min-h-20 items-center justify-center text-[var(--accent)]">
              <Images size={24} />
            </span>
          )}
          <span className="block text-center text-xs text-[var(--accent)]">
            {bytes ? 'Change photo' : 'Choose photo'}
          </span>
          <input
            type="file"
            className="sr-only"
            aria-label={title}
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void pick(file, end);
            }}
          />
        </label>
        {bytes && (
          <button
            type="button"
            disabled={busy}
            className="text-xs underline"
            onClick={() => {
              (end ? setLast : setFirst)('');
              setError('');
            }}
          >
            Remove {end ? 'last' : 'first'} frame
          </button>
        )}
      </div>
    );
  }
  if (!open)
    return (
      <div className="space-y-2">
        {children}
        <button
          type="button"
          className={chip + ' inline-flex items-center gap-2 text-[var(--accent)]'}
          onClick={start}
        >
          <Images size={16} />
          Animate a photo
        </button>
      </div>
    );

  return (
    <div className="space-y-3 rounded-2xl border border-[var(--separator)] p-3 text-[13px] text-[var(--label-primary)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold">Photo to video · {aspectRatio}</span>
        <button
          type="button"
          disabled={busy}
          className="text-xs text-[var(--accent)]"
          onClick={() => {
            setFirst('');
            setLast('');
            setOpen(false);
          }}
        >
          Cancel
        </button>
      </div>
      {busy && <p role="status">{options ? 'Preparing preview…' : 'Checking video support…'}</p>}
      {error && <p role="alert">{error}</p>}
      {options && (
        <>
          <div className={'grid gap-3 ' + (options.lastFrame ? 'grid-cols-2' : 'grid-cols-1')}>
            {frame(false)}
            {options.lastFrame && frame(true)}
          </div>
          <p className="text-xs font-semibold">Camera movement</p>
          <div className="flex flex-wrap gap-1.5">
            {Array.from(moves.keys()).map((m) => (
              <button
                type="button"
                key={m}
                aria-pressed={move === m}
                className={move === m ? selected : chip}
                onClick={() => setMove(m)}
              >
                {m}
              </button>
            ))}
          </div>
          <textarea
            className="w-full rounded-xl bg-[var(--bg-tertiary)] p-3"
            rows={2}
            maxLength={1500}
            aria-label="Motion description"
            placeholder="Describe the action, lighting or camera movement"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
          {prompt.length > 1500 && (
            <p role="alert">Shorten the description to leave room for your camera move.</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            Clip length{' '}
            {options.durations.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={duration === n}
                className={duration === n ? selected : chip}
                onClick={() => setDuration(n)}
              >
                {n}s
              </button>
            ))}
          </div>
          <p className="text-xs font-semibold">
            Estimated use · 1 clip {remaining != null && '· About ' + remaining + ' left today'}
          </p>
          <p className="text-xs leading-relaxed text-[var(--label-secondary)]">
            Generating sends the previewed {last ? 'frames' : 'frame'}, motion, format and duration
            to Bravlo and {options.provider}. Provider charges may apply.{' '}
            {replacing && 'This will replace the existing clip.'}
          </p>
          <button
            type="button"
            disabled={
              busy || !!error || !first || !prompt || prompt.length > 1500 || remaining === 0
            }
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 font-bold text-[#17100b] disabled:opacity-50"
            onClick={() =>
              submit({
                firstFrame: first,
                ...(last ? { lastFrame: last } : {}),
                provider: options.provider,
                prompt,
                aspectRatio,
                durationSeconds: duration,
              })
            }
          >
            <FilmStrip size={16} />
            Animate {duration}s clip
          </button>
        </>
      )}
    </div>
  );
}
