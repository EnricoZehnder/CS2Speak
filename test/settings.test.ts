import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyPatch, DEFAULT_SETTINGS, mergeDeep, normalizeSettings } from '../src/main/settings';
import { SettingsStore } from '../src/main/settings-store';

describe('normalizeSettings', () => {
  it('returns defaults for junk', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings('nope')).toEqual(DEFAULT_SETTINGS);
  });

  it('clamps numbers and rejects bad values', () => {
    const s = normalizeSettings({
      targetLang: 'klingon',
      provider: 'babelfish',
      overlay: { fontSize: 500, opacity: -1, maxMessages: 3.6, stackFrom: 'left' },
    });
    expect(s.targetLang).toBe('en');
    expect(s.provider).toBe('google');
    expect(s.overlay.fontSize).toBe(32);
    expect(s.overlay.opacity).toBe(0);
    expect(s.overlay.maxMessages).toBe(4);
    expect(s.overlay.stackFrom).toBe('bottom');
  });

  it('survives nested sections of the wrong type', () => {
    const s = normalizeSettings({ overlay: null, bubble: 5, hotkeys: 'x', reply: [] });
    expect(s.overlay).toEqual(DEFAULT_SETTINGS.overlay);
    expect(s.bubble).toEqual(DEFAULT_SETTINGS.bubble);
  });

  it('allows auto only for the reply language', () => {
    expect(normalizeSettings({ reply: { lang: 'auto' } }).reply.lang).toBe('auto');
    expect(normalizeSettings({ targetLang: 'auto' }).targetLang).toBe('en');
  });
});

describe('mergeDeep / applyPatch', () => {
  it('merges nested objects and ignores unknown keys', () => {
    const merged = mergeDeep({ a: 1, b: { c: 2, d: 3 } }, { b: { c: 9 }, x: 1 });
    expect(merged).toEqual({ a: 1, b: { c: 9, d: 3 } });
  });

  it('can set and clear the overlay bounds', () => {
    const bounds = { x: 1, y: 2, width: 300, height: 200 };
    const s = applyPatch(DEFAULT_SETTINGS, { overlay: { bounds } });
    expect(s.overlay.bounds).toEqual(bounds);
    expect(applyPatch(s, { overlay: { bounds: null } }).overlay.bounds).toBeNull();
  });
});

describe('SettingsStore', () => {
  it('persists settings and encodes secrets', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'cs2speak-settings-'));
    const file = path.join(dir, 'settings.json');
    const codec = {
      encrypt: async (s: string) => Buffer.from(s).toString('base64'),
      decrypt: async (s: string) => Buffer.from(s, 'base64').toString(),
    };
    try {
      const store = await SettingsStore.open(file, codec);
      store.update({ targetLang: 'de', deeplKey: 'secret:fx' });
      await store.flush();

      const raw = JSON.parse(readFileSync(file, 'utf8'));
      expect(raw.targetLang).toBe('de');
      expect(raw.deeplKey).not.toContain('secret');

      const again = await SettingsStore.open(file, codec);
      expect(again.get().deeplKey).toBe('secret:fx');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('starts with defaults when the file is broken', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'cs2speak-settings-'));
    try {
      writeFileSync(path.join(dir, 'settings.json'), '{ nope');
      const store = await SettingsStore.open(path.join(dir, 'settings.json'));
      expect(store.get()).toEqual(DEFAULT_SETTINGS);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
