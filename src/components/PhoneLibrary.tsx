import React, { useEffect, useRef, useState } from 'react';
import {
  DeviceMobile,
  ArrowClockwise,
  DownloadSimple,
  FilmStrip,
  Image as Photo,
} from '@phosphor-icons/react';
import {
  openPhoneAsset,
  phonePage,
  removePhoneAsset,
  type PhoneAsset,
} from '../services/phoneMedia';

const mb = (bytes: number) =>
  bytes < 1000000 ? Math.ceil(bytes / 1000) + ' KB' : (bytes / 1000000).toFixed(1) + ' MB';

function Library({ uid, current }: { uid: string; current?: () => boolean }) {
  const [files, setFiles] = useState<PhoneAsset[]>([]);
  const [next, setNext] = useState<string>();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [selection, setSelection] = useState<{ file: PhoneAsset; url: string }>();
  const [confirm, setConfirm] = useState(false);
  const seq = useRef(0);
  const active = (n: number) => seq.current === n && (current?.() ?? true);
  useEffect(
    () => () => {
      if (selection) URL.revokeObjectURL(selection.url);
    },
    [selection],
  );
  async function load(token?: string) {
    const id = ++seq.current;
    setBusy('Loading file details…');
    setError('');
    setConfirm(false);
    setSelection(undefined);
    try {
      const page = await phonePage(uid, token);
      if (!active(id)) return;
      setFiles((old) =>
        token
          ? [...old, ...page.files.filter((f) => !old.some((p) => p.path === f.path))]
          : page.files,
      );
      setNext(page.next);
    } catch {
      if (active(id)) setError('Could not load your uploads. Check your connection and refresh.');
    } finally {
      if (active(id)) setBusy('');
    }
  }
  useEffect(() => {
    void load();
    return () => {
      seq.current++;
    };
  }, [uid]);
  async function select(file: PhoneAsset) {
    const id = ++seq.current;
    setBusy('Opening ' + mb(file.size) + '…');
    setError('');
    setConfirm(false);
    setSelection(undefined);
    try {
      const blob = await openPhoneAsset(uid, file);
      if (active(id)) setSelection({ file, url: URL.createObjectURL(blob) });
    } catch {
      if (active(id)) setError('This file could not be opened. Refresh and try again.');
    } finally {
      if (active(id)) setBusy('');
    }
  }
  async function remove(file: PhoneAsset) {
    const id = ++seq.current;
    setBusy('Removing copy…');
    setError('');
    try {
      await removePhoneAsset(uid, file);
      if (!active(id)) return;
      setFiles((old) => old.filter((x) => x.path !== file.path));
      setSelection(undefined);
      setConfirm(false);
    } catch {
      if (active(id)) setError('Could not remove the copy. Refresh to check its status.');
    } finally {
      if (active(id)) setBusy('');
    }
  }
  return (
    <div className="space-y-3 pt-4 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span>
          {files.length} {files.length === 1 ? 'file' : 'files'} ·{' '}
          {mb(files.reduce((n, f) => n + f.size, 0))} {next ? 'loaded' : 'in phone uploads'}
        </span>
        <button
          className="ios-button ios-button-tinted"
          disabled={!!busy}
          onClick={() => void load()}
        >
          <ArrowClockwise size={16} /> Refresh
        </button>
      </div>
      {!busy && !files.length && !error && (
        <p>
          In Bravlo on your iPhone, add a photo or video to a scene, then tap Upload to Bravlo. Use
          the same account here.
        </p>
      )}
      {!!files.length && (
        <p className="text-[var(--label-secondary)]">Choose a file to download it for preview.</p>
      )}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-64 overflow-y-auto">
        {files.map((f) => {
          const photo = f.type === 'image/jpeg';
          const Icon = photo ? Photo : FilmStrip;
          return (
            <button
              key={f.path}
              disabled={!!busy}
              aria-pressed={selection?.file.path === f.path}
              className="text-left rounded-xl border border-[var(--separator)] p-3 hover:bg-[var(--bg-secondary)] aria-pressed:border-[var(--accent)]"
              onClick={() => void select(f)}
            >
              <span className="flex gap-2 items-center font-semibold">
                <Icon size={18} />
                {photo ? 'Photo' : 'Video'} · {mb(f.size)}
              </span>
              <span className="text-xs text-[var(--label-secondary)]">
                {new Date(f.created).toLocaleString()} · {f.name.slice(7, 15)}
              </span>
            </button>
          );
        })}
      </div>
      {next && (
        <button
          disabled={!!busy}
          className="ios-button ios-button-tinted"
          onClick={() => void load(next)}
        >
          Load more
        </button>
      )}
      <div role="status">{busy || error}</div>
      {selection && (
        <div className="space-y-3">
          {selection.file.type === 'image/jpeg' ? (
            <img src={selection.url} className="max-h-80 mx-auto" alt="Selected iPhone upload" />
          ) : (
            <video
              controls
              playsInline
              src={selection.url}
              className="max-h-80 mx-auto"
              onError={() =>
                setError(
                  'This browser cannot play this video. Save it to your computer to watch it.',
                )
              }
            />
          )}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={selection.url}
              download={selection.file.name}
              className="ios-button ios-button-tinted"
            >
              <DownloadSimple size={16} />
              Save a copy
            </a>
            <button disabled={!!busy} onClick={() => setConfirm(true)}>
              Remove from library
            </button>
          </div>
          {confirm && (
            <div className="flex flex-wrap items-center gap-3">
              <span>Delete this online copy? The file on your phone stays there.</span>
              <button disabled={!!busy} onClick={() => setConfirm(false)}>
                Cancel
              </button>
              <button
                className="text-red-500 font-semibold"
                disabled={!!busy}
                onClick={() => void remove(selection.file)}
              >
                Delete online copy
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PhoneLibrary({ uid, current }: { uid: string; current?: () => boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <section className="ios-card bg-[var(--bg-tertiary)] rounded-2xl p-4">
      <button
        className="w-full flex items-center gap-3 text-sm font-semibold"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <DeviceMobile size={22} className="text-[var(--accent)]" /> iPhone uploads{' '}
        <span className="ml-auto text-[var(--accent)]">{open ? 'Close' : 'Browse'}</span>
      </button>
      {open && <Library key={uid} uid={uid} current={current} />}
    </section>
  );
}
