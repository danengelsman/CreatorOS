import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Same slot-based hook harness as studioHubInteraction.test.ts:
// useState persists across manual re-renders, useEffect never runs.
// That last part is the point here — with effects inert, the saved
// offer subscription never delivers, so the publish form sits in the
// gate's initial "loading" state, which is exactly the unresolved
// state the Codex P2 fix must keep from accepting a publish.
const h = vi.hoisted(() => ({
  slots: [] as any[],
  index: 0,
  writes: [] as any[],
  docs: new Map<string, any>(),
  nextId: 0,
}));
vi.mock('react', async (importOriginal) => {
  const real = await importOriginal<typeof import('react')>();
  const useState = (initial: any) => {
    const i = h.index++;
    if (!(i in h.slots)) h.slots[i] = typeof initial === 'function' ? initial() : initial;
    return [
      h.slots[i],
      (next: any) => {
        h.slots[i] = typeof next === 'function' ? next(h.slots[i]) : next;
      },
    ];
  };
  const useRef = (initial: any) => {
    const i = h.index++;
    return (h.slots[i] ??= { current: initial });
  };
  return { ...real, useState, useRef, useEffect: () => {} };
});
vi.mock('../src/firebase', () => ({ db: {}, auth: { currentUser: null } }));
vi.mock('../src/components/ContentIdeaGenerator', () => ({ default: () => null }));
vi.mock('../src/components/ViralTemplatesLibrary', () => ({ default: () => null }));
vi.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (...args: any[]) => ({ id: args.length === 3 ? args[2] : `project-${++h.nextId}` }),
  serverTimestamp: () => 'timestamp',
  onSnapshot: () => () => {},
  runTransaction: async (_db: any, callback: any) => {
    await callback({
      get: async (ref: any) => ({
        exists: () => h.docs.has(ref.id),
        data: () => h.docs.get(ref.id),
      }),
      set: (ref: any, value: any) => {
        h.writes.push({ id: ref.id, value });
        h.docs.set(ref.id, value);
      },
      update: (ref: any, value: any) => {
        h.writes.push({ id: ref.id, value });
        h.docs.set(ref.id, { ...h.docs.get(ref.id), ...value });
      },
    });
  },
}));
import { StudioHubContent } from '../src/components/studio/StudioHub';

function find(node: any, predicate: (node: any) => boolean): any {
  if (!node || typeof node !== 'object') return undefined;
  if (predicate(node)) return node;
  for (const child of React.Children.toArray(node.props?.children)) {
    const result = find(child, predicate);
    if (result) return result;
  }
}
const text = (n: any): string =>
  typeof n === 'string'
    ? n
    : React.isValidElement(n)
      ? React.Children.toArray((n.props as any).children)
          .map(text)
          .join('')
      : '';
function button(tree: any, label: string) {
  const result = find(tree, (n) => n.type === 'button' && text(n).trim() === label);
  expect(result, `button ${label}`).toBeTruthy();
  return result;
}

beforeEach(() => {
  const data = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  h.slots = [];
  h.index = 0;
  h.writes = [];
  h.docs.clear();
  h.nextId = 0;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('StudioHub publish form offer gate', () => {
  it('keeps Save as published disabled and writes nothing while the offer lookup is unresolved', async () => {
    const project = {
      id: 'ready',
      userId: 'owner',
      type: 'content',
      name: 'Ready draft',
      status: 'Draft',
      studioStage: 'production',
    };
    const props = {
      user: { uid: 'owner' },
      brand: null,
      projects: [project],
      isProjectsLoading: false,
      projectsLoadError: false,
      onOpenProject: vi.fn(),
    };
    const render = () => {
      h.index = 0;
      return StudioHubContent(props as any);
    };
    button(render(), 'Mark as published').props.onClick();
    const form = render();
    // The form says why it is waiting, offers no launch checkbox yet,
    // and the publish action is disabled.
    expect(text(form)).toContain('Checking your saved offer');
    expect(text(form)).not.toContain('I put my offer in this video');
    const save = button(form, 'Save as published');
    expect(save.props.disabled).toBe(true);
    // Even if the handler is invoked directly, the gate guard refuses
    // the write and explains itself instead of snapshotting a guess.
    save.props.onClick();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(h.writes).toHaveLength(0);
    expect(text(render())).toContain('Your saved offer could not be checked yet');
  });
});
