import { EventEmitter } from 'node:events';
import type { ChatLine, ChatMessage, Settings, Status } from '../shared/types';
import { isOwnMessage, parseChatLine } from './chat-parser';
import { LogTailer, type TailState } from './tailer';
import { createProvider, Translator, type FetchLike } from './translate';

const HISTORY_SIZE = 100;

export interface ChatServiceDeps {
  fetch: FetchLike;
  findLog: () => Promise<string | null>;
  pollInterval?: number;
}

export function wantsChannel(line: ChatLine, s: Settings): boolean {
  if (line.channel === 'ct' || line.channel === 't') return s.translateTeam;
  return s.translateAll;
}

export class ChatService extends EventEmitter {
  private tailer: LogTailer | null = null;
  private history: ChatMessage[] = [];
  private nextId = 1;
  private status: Status = { log: 'no-path', logPath: '' };
  private translator: Translator;
  private lastLang: string | undefined;
  private generation = 0;

  constructor(
    private settings: Settings,
    private readonly deps: ChatServiceDeps,
  ) {
    super();
    this.translator = new Translator(createProvider(settings, deps.fetch));
  }

  async start(): Promise<void> {
    await this.watch();
  }

  stop(): void {
    this.generation++;
    this.tailer?.stop();
    this.tailer?.removeAllListeners();
    this.tailer = null;
  }

  async applySettings(next: Settings): Promise<void> {
    const prev = this.settings;
    this.settings = next;
    if (
      next.provider !== prev.provider ||
      next.deeplKey !== prev.deeplKey ||
      next.libreUrl !== prev.libreUrl ||
      next.libreKey !== prev.libreKey
    ) {
      this.translator.setProvider(createProvider(next, this.deps.fetch));
      this.setStatus({ translateError: undefined });
    }
    if (next.logPath !== prev.logPath) await this.watch();
  }

  getHistory(): ChatMessage[] {
    return [...this.history];
  }

  getStatus(): Status {
    return { ...this.status };
  }

  lastLanguage(): string | undefined {
    return this.lastLang;
  }

  async translateText(text: string, target: string): Promise<string> {
    const r = await this.translator.translate(text, target);
    return r.text;
  }

  handleLine(raw: string): ChatMessage | null {
    const line = parseChatLine(raw);
    if (!line) return null;
    if (isOwnMessage(line, this.settings.ownName)) return null;
    if (!wantsChannel(line, this.settings)) return null;
    return this.add(line);
  }

  add(line: ChatLine): ChatMessage {
    const msg: ChatMessage = { ...line, id: this.nextId++, time: Date.now(), state: 'pending' };
    this.history.push(msg);
    if (this.history.length > HISTORY_SIZE) this.history.shift();
    this.emit('message', { ...msg });
    void this.translate(msg);
    return msg;
  }

  private async translate(msg: ChatMessage): Promise<void> {
    const target = this.settings.targetLang;
    try {
      const r = await this.translator.translate(msg.text, target);
      msg.sourceLang = r.detected;
      if (r.skipped) msg.state = 'skipped';
      else if (r.same) msg.state = 'same';
      else {
        msg.state = 'done';
        msg.translated = r.text;
        if (r.detected) this.lastLang = r.detected;
      }
      if (this.status.translateError) this.setStatus({ translateError: undefined });
    } catch (err) {
      msg.state = 'error';
      msg.error = errorMessage(err);
      this.setStatus({ translateError: msg.error });
    }
    this.emit('message', { ...msg });
  }

  private async watch(): Promise<void> {
    this.stop();
    const gen = this.generation;
    let file = this.settings.logPath;
    if (!file) {
      file = (await this.deps.findLog()) ?? '';
      if (gen !== this.generation) return;
    }
    if (!file) {
      this.setStatus({ log: 'no-path', logPath: '', message: undefined });
      return;
    }

    this.setStatus({ log: 'waiting', logPath: file, message: undefined });
    const tailer = new LogTailer(file, { interval: this.deps.pollInterval });
    tailer.on('line', (l: string) => this.handleLine(l));
    tailer.on('state', (state: TailState, message?: string) =>
      this.setStatus({ log: state, logPath: file, message }),
    );
    this.tailer = tailer;
    tailer.start();
  }

  private setStatus(patch: Partial<Status>): void {
    this.status = { ...this.status, ...patch };
    this.emit('status', this.getStatus());
  }
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    if (err.name === 'TimeoutError' || err.name === 'AbortError') return 'Translation timed out';
    if (err.message === 'fetch failed') return 'Could not reach the translation service';
    return err.message;
  }
  return String(err);
}
