import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bindCommand, buildReplyCfg, sanitizeChat, writeReplyCfg } from '../src/main/reply-cfg';

describe('sanitizeChat', () => {
  it('removes characters that would break the console command', () => {
    expect(sanitizeChat('say "hi"; quit')).toBe("say 'hi', quit");
    expect(sanitizeChat('line one\nline two')).toBe('line one line two');
    expect(sanitizeChat('a // b')).toBe('a / b');
  });

  it('limits the length', () => {
    expect(sanitizeChat('x'.repeat(500))).toHaveLength(127);
  });
});

describe('buildReplyCfg', () => {
  it('writes say or say_team', () => {
    expect(buildReplyCfg('hola', false)).toContain('say "hola"');
    expect(buildReplyCfg('hola', true)).toContain('say_team "hola"');
  });

  it('refuses empty messages', () => {
    expect(() => buildReplyCfg('  ;  ', false)).not.toThrow();
    expect(() => buildReplyCfg('   ', false)).toThrow();
  });
});

describe('writeReplyCfg', () => {
  it('writes next to the log into the cfg folder', async () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), 'cs2speak-cfg-'));
    try {
      mkdirSync(path.join(dir, 'cfg'));
      const file = await writeReplyCfg(path.join(dir, 'console.log'), 'привет', false);
      expect(file).toBe(path.join(dir, 'cfg', 'cs2speak_reply.cfg'));
      expect(readFileSync(file, 'utf8')).toContain('say "привет"');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails clearly without a cfg folder', async () => {
    await expect(writeReplyCfg('/nowhere/console.log', 'hi', false)).rejects.toThrow(/cfg folder/);
    await expect(writeReplyCfg('', 'hi', false)).rejects.toThrow(/console.log path/);
  });
});

it('builds the bind command', () => {
  expect(bindCommand('F8')).toBe('bind "F8" "exec cs2speak_reply"');
});
