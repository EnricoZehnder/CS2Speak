import { describe, expect, it } from 'vitest';
import { ForegroundWatcher, isGameTitle } from '../src/main/foreground';

describe('isGameTitle', () => {
  it('matches the CS2 window', () => {
    expect(isGameTitle('Counter-Strike 2')).toBe(true);
    expect(isGameTitle(' Counter-Strike 2 ')).toBe(true);
  });

  it('ignores everything else', () => {
    expect(isGameTitle('Counter-Strike 2 guide - YouTube')).toBe(false);
    expect(isGameTitle('Steam')).toBe(false);
    expect(isGameTitle('')).toBe(false);
    expect(isGameTitle(null)).toBe(false);
  });
});

describe('ForegroundWatcher', () => {
  it('emits only when the state changes', () => {
    const titles = ['Steam', 'Counter-Strike 2', 'Counter-Strike 2', 'Discord'];
    const w = new ForegroundWatcher(() => titles.shift() ?? null);
    const seen: boolean[] = [];
    w.on('change', (v: boolean) => seen.push(v));
    for (let i = 0; i < 4; i++) w.check();
    expect(seen).toEqual([false, true, false]);
    expect(w.gameActive).toBe(false);
  });

  it('keeps the last state when the query throws', () => {
    let fail = false;
    const w = new ForegroundWatcher(() => {
      if (fail) throw new Error('nope');
      return 'Counter-Strike 2';
    });
    w.check();
    fail = true;
    w.check();
    expect(w.gameActive).toBe(true);
  });
});
