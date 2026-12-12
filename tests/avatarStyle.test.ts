import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/firebase', () => ({
  db: {},
  auth: { currentUser: null },
  serverTimestamp: () => null,
}));
vi.mock('../src/services/gemini', () => ({
  generateVideo: vi.fn(),
  getOperationStatus: vi.fn(),
}));
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  addDoc: vi.fn(),
}));
vi.mock('localforage', () => ({
  default: { setItem: vi.fn(async () => undefined), getItem: vi.fn(async () => null) },
}));

import {
  AVATAR_STYLES,
  DEFAULT_AVATAR_STYLE,
  avatarStylePromptSegment,
  getAvatarStyle,
} from '../src/lib/avatarStyles';
import { useVideoGeneration } from '../src/hooks/useVideoGeneration';
import VideoScriptEditor from '../src/components/VideoScriptEditor';

describe('Avatar Style list (approved spec, 2026-12-11)', () => {
  it('has exactly the five locked styles in order, with Everyday Creator as the default', () => {
    expect(AVATAR_STYLES.map((s) => s.label)).toEqual([
      'Everyday Creator',
      'Podcast Host',
      'Clean Studio',
      '3D Character',
      'Modern Professional',
    ]);
    expect(DEFAULT_AVATAR_STYLE).toBe('Everyday Creator');
    expect(AVATAR_STYLES[0].label).toBe(DEFAULT_AVATAR_STYLE);
  });

  it('carries the exact UI descriptions from the spec', () => {
    expect(getAvatarStyle('Everyday Creator').uiDescription).toBe(
      'Casual, natural look filmed in a cozy home setting—feels like a real person talking to a friend.',
    );
    expect(getAvatarStyle('Podcast Host').uiDescription).toBe(
      'Seated at a studio mic with headphones for a credible, conversational show vibe.',
    );
    expect(getAvatarStyle('Clean Studio').uiDescription).toBe(
      'Simple, distraction-free presenter on a solid neutral backdrop—great for tutorials and slides.',
    );
    expect(getAvatarStyle('3D Character').uiDescription).toBe(
      'Expressive animated 3D avatar that brings stories and commentary to life without showing a real face.',
    );
    expect(getAvatarStyle('Modern Professional').uiDescription).toBe(
      'Smart-casual look in a warm, modern workspace—polished without feeling stiff.',
    );
  });

  it('falls back to the default style for an unknown label', () => {
    expect(getAvatarStyle('Not A Style').label).toBe('Everyday Creator');
  });
});

describe('avatarStylePromptSegment (the segment the auto prompt appends)', () => {
  it('adds the Everyday Creator language for avatar videos', () => {
    const segment = avatarStylePromptSegment('avatar', 'Everyday Creator');
    expect(segment).toContain('Avatar style (Everyday Creator)');
    expect(segment).toContain('cozy home setting');
    expect(segment).toContain('real person talking to a friend');
  });

  it('adds the Podcast Host language for avatar videos', () => {
    const segment = avatarStylePromptSegment('avatar', 'Podcast Host');
    expect(segment).toContain('boom microphone');
    expect(segment).toContain('over-ear headphones');
  });

  it('makes 3D Character clearly animated rather than a photorealistic person', () => {
    const segment = avatarStylePromptSegment('avatar', '3D Character');
    expect(segment).toContain('stylized 3D animated character');
    expect(segment).toContain('rather than a real photorealistic person');
  });

  it('adds no avatar style language for faceless or upload videos', () => {
    for (const style of AVATAR_STYLES) {
      expect(avatarStylePromptSegment('faceless', style.label)).toBe('');
      expect(avatarStylePromptSegment('upload', style.label)).toBe('');
    }
  });
});

describe('useVideoGeneration avatarStyle state', () => {
  it('defaults avatarStyle to Everyday Creator', () => {
    let captured: ReturnType<typeof useVideoGeneration> | null = null;
    function Probe() {
      captured = useVideoGeneration({
        body: 'A script body',
        title: 'My Video',
        platform: 'YouTube',
        brand: null,
        user: null,
        showToast: vi.fn(),
      });
      return null;
    }
    renderToStaticMarkup(React.createElement(Probe));
    expect(captured).not.toBeNull();
    expect(captured!.avatarStyle).toBe('Everyday Creator');
    expect(typeof captured!.setAvatarStyle).toBe('function');
  });
});

const editorProps = {
  showSettings: true,
  videoAspect: '9:16' as const,
  setVideoAspect: vi.fn(),
  videoLength: 'Short (5s)',
  setVideoLength: vi.fn(),
  avatarGender: 'Female',
  setAvatarGender: vi.fn(),
  avatarClothing: 'Professional business attire',
  setAvatarClothing: vi.fn(),
  avatarStyle: 'Everyday Creator',
  setAvatarStyle: vi.fn(),
  backgroundStyle: 'Modern office with soft lighting',
  setBackgroundStyle: vi.fn(),
  textOverlay: '',
  setTextOverlay: vi.fn(),
  ttsScript: 'Hello',
  setTtsScript: vi.fn(),
  editedPrompt: 'Prompt',
  setEditedPrompt: vi.fn(),
  isPromptCustomized: false,
  setIsPromptCustomized: vi.fn(),
};

describe('VideoScriptEditor Avatar Style picker', () => {
  it('shows the Avatar Style picker with all five styles under AI Avatar', () => {
    const html = renderToStaticMarkup(
      React.createElement(VideoScriptEditor, {
        ...editorProps,
        videoStyle: 'avatar' as const,
        setVideoStyle: vi.fn(),
      }),
    );
    expect(html).toContain('Avatar Style');
    for (const style of AVATAR_STYLES) {
      expect(html).toContain(style.label);
    }
    expect(html).toContain(getAvatarStyle('Everyday Creator').uiDescription);
  });

  it('shows the selected style description as helper text', () => {
    const html = renderToStaticMarkup(
      React.createElement(VideoScriptEditor, {
        ...editorProps,
        videoStyle: 'avatar' as const,
        setVideoStyle: vi.fn(),
        avatarStyle: 'Podcast Host',
      }),
    );
    expect(html).toContain(getAvatarStyle('Podcast Host').uiDescription);
  });

  it('does not show the Avatar Style picker for faceless videos', () => {
    const html = renderToStaticMarkup(
      React.createElement(VideoScriptEditor, {
        ...editorProps,
        videoStyle: 'faceless' as const,
        setVideoStyle: vi.fn(),
      }),
    );
    expect(html).not.toContain('Avatar Style');
  });
});
