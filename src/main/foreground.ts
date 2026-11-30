import { EventEmitter } from 'node:events';

export type TitleQuery = () => string | null;

const CS2_TITLE = /^Counter-Strike 2$/;

export function isGameTitle(title: string | null): boolean {
  return title !== null && CS2_TITLE.test(title.trim());
}

// Emits 'change' with true/false whenever CS2 becomes or stops being the active window.
export class ForegroundWatcher extends EventEmitter {
  private timer: NodeJS.Timeout | null = null;
  private active: boolean | null = null;

  constructor(
    private readonly query: TitleQuery,
    private readonly interval = 400,
  ) {
    super();
  }

  get gameActive(): boolean {
    return this.active ?? false;
  }

  start(): void {
    if (this.timer) return;
    this.check();
    this.timer = setInterval(() => this.check(), this.interval);
    this.timer.unref();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  check(): void {
    let title: string | null;
    try {
      title = this.query();
    } catch {
      // keep the last known state
      return;
    }
    const active = isGameTitle(title);
    if (active !== this.active) {
      this.active = active;
      this.emit('change', active);
    }
  }
}

// Reads the title of the foreground window through user32. This only asks Windows about
// the window, it never opens the game process.
export function windowsTitleQuery(): TitleQuery | null {
  if (process.platform !== 'win32') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require('koffi') as typeof import('koffi');
    const user32 = koffi.load('user32.dll');
    const getForegroundWindow = user32.func('void *__stdcall GetForegroundWindow()');
    const getWindowText = user32.func(
      'int __stdcall GetWindowTextW(void *hWnd, _Out_ uint8_t *lpString, int nMaxCount)',
    );
    const buf = Buffer.alloc(512);
    return () => {
      const hwnd = getForegroundWindow();
      if (!hwnd) return null;
      const len = getWindowText(hwnd, buf, buf.length / 2) as number;
      return len > 0 ? buf.toString('utf16le', 0, len * 2) : '';
    };
  } catch (err) {
    console.warn('foreground detection unavailable', err);
    return null;
  }
}
