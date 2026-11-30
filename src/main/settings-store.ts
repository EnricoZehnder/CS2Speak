import { EventEmitter } from 'node:events';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { DeepPartial, Settings } from '../shared/types';
import { applyPatch, normalizeSettings } from './settings';

export interface SecretCodec {
  encrypt(plain: string): Promise<string>;
  decrypt(stored: string): Promise<string>;
}

const SECRET_KEYS = ['deeplKey', 'libreKey'] as const;
const PREFIX = 'enc:';

export class SettingsStore extends EventEmitter {
  private saveTimer: NodeJS.Timeout | null = null;

  private constructor(
    private readonly file: string,
    private current: Settings,
    private readonly codec?: SecretCodec,
  ) {
    super();
  }

  static async open(file: string, codec?: SecretCodec): Promise<SettingsStore> {
    let raw: unknown = {};
    try {
      raw = JSON.parse(await fs.readFile(file, 'utf8'));
    } catch {
      // first run or broken file, fall back to defaults
    }
    const s = normalizeSettings(raw);
    for (const key of SECRET_KEYS) s[key] = await decode(s[key], codec);
    return new SettingsStore(file, s, codec);
  }

  get(): Settings {
    return this.current;
  }

  update(patch: DeepPartial<Settings>): Settings {
    const prev = this.current;
    this.current = applyPatch(prev, patch);
    this.scheduleSave();
    this.emit('change', this.current, prev);
    return this.current;
  }

  async flush(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    await this.save();
  }

  private scheduleSave(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.save().catch((err) => console.error('failed to save settings', err));
    }, 300);
  }

  private async save(): Promise<void> {
    const out: Settings = { ...this.current };
    for (const key of SECRET_KEYS) out[key] = await encode(out[key], this.codec);
    await fs.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(out, null, 2), 'utf8');
    await fs.rename(tmp, this.file);
  }
}

async function encode(value: string, codec?: SecretCodec): Promise<string> {
  if (!value || !codec) return value;
  try {
    return PREFIX + (await codec.encrypt(value));
  } catch {
    return value;
  }
}

async function decode(value: string, codec?: SecretCodec): Promise<string> {
  if (!value.startsWith(PREFIX) || !codec) return value;
  try {
    return await codec.decrypt(value.slice(PREFIX.length));
  } catch {
    return '';
  }
}
