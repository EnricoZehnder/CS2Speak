import { EventEmitter } from 'node:events';
import { promises as fs } from 'node:fs';
import { StringDecoder } from 'node:string_decoder';

export type TailState = 'waiting' | 'watching' | 'error';

export interface TailerOptions {
  interval?: number;
  // read the existing file content instead of starting at the end
  fromStart?: boolean;
}

const MAX_CHUNK = 1024 * 1024;

export class LogTailer extends EventEmitter {
  private offset = 0;
  private ino: number | bigint | null = null;
  private partial = '';
  private decoder = new StringDecoder('utf8');
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private first = true;
  private state: TailState | null = null;
  private readonly interval: number;
  private readonly fromStart: boolean;

  constructor(
    readonly file: string,
    opts: TailerOptions = {},
  ) {
    super();
    this.interval = opts.interval ?? 250;
    this.fromStart = opts.fromStart ?? false;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.tick();
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  // exposed for tests, normally driven by the timer
  async poll(): Promise<void> {
    let stat;
    try {
      stat = await fs.stat(this.file);
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        this.setState('waiting');
        // whatever shows up later is a fresh log, read it from the top
        this.first = false;
        this.reset(null);
      } else {
        this.setState('error', (err as Error).message);
      }
      return;
    }

    if (this.first) {
      this.first = false;
      this.ino = stat.ino;
      this.offset = this.fromStart ? 0 : stat.size;
    } else if (this.ino !== null && stat.ino !== this.ino) {
      this.reset(stat.ino);
    } else if (stat.size < this.offset) {
      // the game truncates the log on launch
      this.reset(stat.ino);
    }
    this.ino = stat.ino;
    this.setState('watching');

    while (this.offset < stat.size) {
      const len = Math.min(stat.size - this.offset, MAX_CHUNK);
      const buf = await this.read(this.offset, len);
      if (buf.length === 0) break;
      this.offset += buf.length;
      this.push(this.decoder.write(buf));
    }
  }

  private async tick(): Promise<void> {
    if (!this.running) return;
    try {
      await this.poll();
    } catch (err) {
      this.setState('error', (err as Error).message);
    }
    if (this.running) this.timer = setTimeout(() => void this.tick(), this.interval);
  }

  private async read(position: number, length: number): Promise<Buffer> {
    const fh = await fs.open(this.file, 'r');
    try {
      const buf = Buffer.alloc(length);
      const { bytesRead } = await fh.read(buf, 0, length, position);
      return buf.subarray(0, bytesRead);
    } finally {
      await fh.close();
    }
  }

  private push(chunk: string): void {
    const data = this.partial + chunk;
    const lines = data.split(/\r?\n/);
    this.partial = lines.pop() ?? '';
    for (const line of lines) {
      if (line.length > 0) this.emit('line', line);
    }
  }

  private reset(ino: number | bigint | null): void {
    this.offset = 0;
    this.ino = ino;
    this.partial = '';
    this.decoder = new StringDecoder('utf8');
  }

  private setState(state: TailState, message?: string): void {
    if (state === this.state && state !== 'error') return;
    this.state = state;
    this.emit('state', state, message);
  }
}
