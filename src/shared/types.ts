export type Channel = 'all' | 'ct' | 't' | 'spec';

export interface ChatLine {
  channel: Channel;
  player: string;
  text: string;
  dead: boolean;
  location?: string;
}

export type TranslationState = 'pending' | 'done' | 'same' | 'skipped' | 'error';

export interface ChatMessage extends ChatLine {
  id: number;
  time: number;
  state: TranslationState;
  translated?: string;
  sourceLang?: string;
  error?: string;
}

export type ProviderId = 'google' | 'deepl' | 'libre';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OverlaySettings {
  enabled: boolean;
  bounds: Rect | null;
  fontSize: number;
  width: number;
  opacity: number;
  lifetime: number;
  maxMessages: number;
  showOriginal: boolean;
  stackFrom: 'top' | 'bottom';
  onlyInGame: boolean;
}

export interface Settings {
  logPath: string;
  targetLang: string;
  provider: ProviderId;
  deeplKey: string;
  libreUrl: string;
  libreKey: string;
  ownName: string;
  translateAll: boolean;
  translateTeam: boolean;
  showSameLanguage: boolean;
  overlay: OverlaySettings;
  bubble: {
    enabled: boolean;
    position: { x: number; y: number } | null;
  };
  hotkeys: {
    toggleOverlay: string;
    openPanel: string;
  };
  reply: {
    lang: string;
    bindKey: string;
  };
  startWithWindows: boolean;
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends object | null ? DeepPartial<NonNullable<T[K]>> | T[K] : T[K];
};

export type LogState = 'watching' | 'waiting' | 'no-path' | 'error';

export interface Status {
  log: LogState;
  logPath: string;
  message?: string;
  translateError?: string;
}

export interface ReplyResult {
  ok: boolean;
  translated?: string;
  file?: string;
  error?: string;
}

export interface PreviewResult {
  ok: boolean;
  text?: string;
  error?: string;
}

export interface Api {
  getVersion(): Promise<string>;
  getSettings(): Promise<Settings>;
  updateSettings(patch: DeepPartial<Settings>): Promise<Settings>;
  onSettings(cb: (s: Settings) => void): void;
  getStatus(): Promise<Status>;
  onStatus(cb: (s: Status) => void): void;
  getHistory(): Promise<ChatMessage[]>;
  onMessage(cb: (m: ChatMessage) => void): void;
  detectLogPath(): Promise<string | null>;
  browseLogPath(): Promise<string | null>;
  previewReply(text: string, lang: string): Promise<PreviewResult>;
  writeReply(text: string, lang: string, team: boolean): Promise<ReplyResult>;
  setEditMode(on: boolean): void;
  onEditMode(cb: (on: boolean) => void): void;
  testOverlay(): void;
  bubbleDrag(dx: number, dy: number): void;
  bubbleDragEnd(): void;
  bubbleClick(): void;
  closePanel(): void;
  quit(): void;
  openRepo(): void;
}
