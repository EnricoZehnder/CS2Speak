import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LogTailer } from '../src/main/tailer';

let dir: string;
let file: string;

beforeEach(() => {
  dir = mkdtempSync(path.join(os.tmpdir(), 'cs2speak-'));
  file = path.join(dir, 'console.log');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function collect(tailer: LogTailer): string[] {
  const lines: string[] = [];
  tailer.on('line', (l: string) => lines.push(l));
  return lines;
}

describe('LogTailer', () => {
  it('skips existing content and reads appended lines', async () => {
    writeFileSync(file, 'old line\n');
    const t = new LogTailer(file);
    const lines = collect(t);
    await t.poll();
    appendFileSync(file, 'first\r\nsecond\n');
    await t.poll();
    expect(lines).toEqual(['first', 'second']);
  });

  it('can start from the beginning', async () => {
    writeFileSync(file, 'a\nb\n');
    const t = new LogTailer(file, { fromStart: true });
    const lines = collect(t);
    await t.poll();
    expect(lines).toEqual(['a', 'b']);
  });

  it('buffers partial lines until they are complete', async () => {
    writeFileSync(file, '');
    const t = new LogTailer(file);
    const lines = collect(t);
    await t.poll();
    appendFileSync(file, 'hel');
    await t.poll();
    expect(lines).toEqual([]);
    appendFileSync(file, 'lo\n');
    await t.poll();
    expect(lines).toEqual(['hello']);
  });

  it('does not break multi-byte characters split across reads', async () => {
    writeFileSync(file, '');
    const t = new LogTailer(file);
    const lines = collect(t);
    await t.poll();
    const bytes = Buffer.from('привет\n', 'utf8');
    appendFileSync(file, bytes.subarray(0, 3));
    await t.poll();
    appendFileSync(file, bytes.subarray(3));
    await t.poll();
    expect(lines).toEqual(['привет']);
  });

  it('starts over when the file is truncated', async () => {
    writeFileSync(file, 'a long first session line\n');
    const t = new LogTailer(file);
    const lines = collect(t);
    await t.poll();
    writeFileSync(file, 'new\n');
    await t.poll();
    expect(lines).toEqual(['new']);
  });

  it('waits for a missing file and reads it fully once it appears', async () => {
    const t = new LogTailer(file);
    const states: string[] = [];
    t.on('state', (s: string) => states.push(s));
    const lines = collect(t);
    await t.poll();
    writeFileSync(file, 'boot\n');
    await t.poll();
    expect(states).toEqual(['waiting', 'watching']);
    expect(lines).toEqual(['boot']);
  });

  it('polls on its own once started', async () => {
    writeFileSync(file, '');
    const t = new LogTailer(file, { interval: 10 });
    const lines = collect(t);
    t.start();
    await new Promise((r) => setTimeout(r, 40));
    appendFileSync(file, 'tick\n');
    await expect.poll(() => lines).toEqual(['tick']);
    t.stop();
  });
});
