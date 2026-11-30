import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { csgoDirFor, findConsoleLog, libraryFolders } from '../src/main/steam';
import { parseVdf } from '../src/main/vdf';

describe('parseVdf', () => {
  it('parses nested objects, escapes and comments', () => {
    const data = parseVdf(`
      // comment
      "libraryfolders"
      {
        "0"
        {
          "path"    "C:\\\\Program Files (x86)\\\\Steam"
          "apps" { "730" "123" }
        }
        unquoted value
      }
    `);
    expect(data).toEqual({
      libraryfolders: {
        '0': { path: 'C:\\Program Files (x86)\\Steam', apps: { '730': '123' } },
        unquoted: 'value',
      },
    });
  });

  it('throws on broken input', () => {
    expect(() => parseVdf('"a" {')).toThrow();
    expect(() => parseVdf('}')).toThrow();
  });
});

describe('steam library lookup', () => {
  let root: string;
  let steam: string;

  beforeEach(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'cs2speak-steam-'));
    steam = path.join(root, 'Steam');
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  function writeLibraries(entries: string): void {
    mkdirSync(path.join(steam, 'steamapps'), { recursive: true });
    writeFileSync(
      path.join(steam, 'steamapps', 'libraryfolders.vdf'),
      `"libraryfolders" { ${entries} }`,
    );
  }

  it('lists libraries with CS2 first', async () => {
    const games = path.join(root, 'Games');
    writeLibraries(`
      "0" { "path" "${esc(steam)}" "apps" { "440" "1" } }
      "1" { "path" "${esc(games)}" "apps" { "730" "1" } }
    `);
    const libs = await libraryFolders(steam);
    expect(libs[0]).toBe(path.normalize(games));
    expect(libs).toContain(path.normalize(steam));
  });

  it('finds console.log in a secondary library', async () => {
    const games = path.join(root, 'Games');
    writeLibraries(`"1" { "path" "${esc(games)}" "apps" { "730" "1" } }`);
    mkdirSync(csgoDirFor(games), { recursive: true });
    expect(await findConsoleLog([steam])).toBe(path.join(csgoDirFor(games), 'console.log'));
  });

  it('returns null when CS2 is not installed', async () => {
    writeLibraries('');
    expect(await findConsoleLog([steam])).toBeNull();
  });

  it('copes with a missing libraryfolders.vdf', async () => {
    expect(await libraryFolders(root)).toEqual([root]);
  });
});

function esc(p: string): string {
  return p.replace(/\\/g, '\\\\');
}
