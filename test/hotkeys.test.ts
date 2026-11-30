import { describe, expect, it } from 'vitest';
import {
  acceleratorFromEvent,
  displayAccelerator,
  keyFromCode,
} from '../src/renderer/settings/hotkeys';

const ev = (
  code: string,
  mods: Partial<Record<'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey', boolean>> = {},
) => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...mods,
});

describe('hotkeys', () => {
  it('maps key codes', () => {
    expect(keyFromCode('KeyT')).toBe('T');
    expect(keyFromCode('Digit4')).toBe('4');
    expect(keyFromCode('F12')).toBe('F12');
    expect(keyFromCode('ArrowUp')).toBe('Up');
    expect(keyFromCode('ShiftLeft')).toBeNull();
  });

  it('builds accelerators', () => {
    expect(acceleratorFromEvent(ev('KeyT', { ctrlKey: true, shiftKey: true }))).toBe(
      'CommandOrControl+Shift+T',
    );
    expect(acceleratorFromEvent(ev('F9'))).toBe('F9');
  });

  it('refuses plain letters without a modifier', () => {
    expect(acceleratorFromEvent(ev('KeyT'))).toBeNull();
  });

  it('formats for display', () => {
    expect(displayAccelerator('CommandOrControl+Shift+F9')).toBe('Ctrl + Shift + F9');
  });
});
