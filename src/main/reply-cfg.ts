import { promises as fs } from 'node:fs';
import path from 'node:path';

export const REPLY_CFG_NAME = 'cs2speak_reply';
const MAX_LENGTH = 127;

// The console splits commands on ";" and has no way to escape quotes inside a string.
export function sanitizeChat(text: string): string {
  return text
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/"/g, "'")
    .replace(/;/g, ',')
    .replace(/\/\//g, '/')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, MAX_LENGTH)
    .trim();
}

export function buildReplyCfg(text: string, team: boolean): string {
  const msg = sanitizeChat(text);
  if (!msg) throw new Error('Nothing to send');
  return `// CS2Speak quick reply, run it with your bind\n${team ? 'say_team' : 'say'} "${msg}"\n`;
}

export function cfgDirFromLog(logPath: string): string {
  return path.join(path.dirname(logPath), 'cfg');
}

export function bindCommand(key: string): string {
  return `bind "${key}" "exec ${REPLY_CFG_NAME}"`;
}

export async function writeReplyCfg(logPath: string, text: string, team: boolean): Promise<string> {
  if (!logPath) throw new Error('Set the console.log path first');
  const dir = cfgDirFromLog(logPath);
  try {
    await fs.access(dir);
  } catch {
    throw new Error(`CS2 cfg folder not found: ${dir}`);
  }
  const file = path.join(dir, `${REPLY_CFG_NAME}.cfg`);
  await fs.writeFile(file, buildReplyCfg(text, team), 'utf8');
  return file;
}
