import { execFile } from 'node:child_process';
import { existsSync, promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseVdf, type VdfObject } from './vdf';

const CS2_APP_ID = '730';
const CS2_DIR = 'Counter-Strike Global Offensive';

export function csgoDirFor(library: string): string {
  return path.join(library, 'steamapps', 'common', CS2_DIR, 'game', 'csgo');
}

export async function findSteamRoots(): Promise<string[]> {
  const roots: string[] = [];
  if (process.platform === 'win32') {
    const fromRegistry = await readRegistry('HKCU\\Software\\Valve\\Steam', 'SteamPath');
    if (fromRegistry) roots.push(path.normalize(fromRegistry));
    const pf86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
    const pf = process.env['ProgramFiles'] ?? 'C:\\Program Files';
    roots.push(path.join(pf86, 'Steam'), path.join(pf, 'Steam'));
  } else {
    const home = os.homedir();
    roots.push(path.join(home, '.steam', 'steam'), path.join(home, '.local', 'share', 'Steam'));
  }
  return [...new Set(roots)].filter((r) => existsSync(r));
}

export async function libraryFolders(steamRoot: string): Promise<string[]> {
  const libs = [steamRoot];
  const vdfPath = path.join(steamRoot, 'steamapps', 'libraryfolders.vdf');
  let data: VdfObject;
  try {
    data = parseVdf(await fs.readFile(vdfPath, 'utf8'));
  } catch {
    return libs;
  }

  const root = (data['libraryfolders'] ?? data['LibraryFolders']) as VdfObject | undefined;
  if (!root || typeof root !== 'object') return libs;

  const withCs2: string[] = [];
  for (const entry of Object.values(root)) {
    // old format: "1" "D:\\Games"; new format: "1" { "path" ... "apps" { ... } }
    if (typeof entry === 'string') {
      libs.push(entry);
    } else if (typeof entry['path'] === 'string') {
      const apps = entry['apps'];
      if (apps && typeof apps === 'object' && CS2_APP_ID in apps) withCs2.push(entry['path']);
      else libs.push(entry['path']);
    }
  }
  // libraries that list CS2 go first
  return [...new Set([...withCs2, ...libs].map((p) => path.normalize(p)))];
}

export async function findConsoleLog(roots?: string[]): Promise<string | null> {
  for (const root of roots ?? (await findSteamRoots())) {
    for (const lib of await libraryFolders(root)) {
      const dir = csgoDirFor(lib);
      if (existsSync(dir)) return path.join(dir, 'console.log');
    }
  }
  return null;
}

function readRegistry(key: string, value: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('reg', ['query', key, '/v', value], { windowsHide: true }, (err, stdout) => {
      if (err) return resolve(null);
      const m = new RegExp(`${value}\\s+REG_\\w+\\s+(.+)`).exec(stdout);
      resolve(m?.[1]?.trim() ?? null);
    });
  });
}
