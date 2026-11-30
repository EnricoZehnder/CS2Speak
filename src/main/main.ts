import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  safeStorage,
  shell,
  Tray,
} from 'electron';
import path from 'node:path';
import { homepage } from '../../package.json';
import type { ChatLine, ChatMessage, DeepPartial, Settings } from '../shared/types';
import { ChatService } from './chat-service';
import { ForegroundWatcher, windowsTitleQuery } from './foreground';
import { writeReplyCfg } from './reply-cfg';
import { SettingsStore } from './settings-store';
import { findConsoleLog } from './steam';
import {
  createBubbleWindow,
  createOverlayWindow,
  createPanelWindow,
  overlayBounds,
  placePanel,
} from './windows';

let store: SettingsStore;
let service: ChatService;
let overlay: BrowserWindow | null = null;
let bubble: BrowserWindow | null = null;
let panel: BrowserWindow | null = null;
let tray: Tray | null = null;
let foreground: ForegroundWatcher | null = null;
let editMode = false;
let quitting = false;
let flushed = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => showPanel());
  app.whenReady().then(init, (err) => {
    console.error(err);
    app.exit(1);
  });
}

app.setAppUserModelId('com.cs2speak.app');

// keep running in the tray when windows are closed
app.on('window-all-closed', () => {});

app.on('before-quit', (e) => {
  quitting = true;
  if (flushed || !store) return;
  // write pending settings before the process goes away
  e.preventDefault();
  void store.flush().finally(() => {
    flushed = true;
    app.quit();
  });
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  foreground?.stop();
  service?.stop();
});

app.on('web-contents-created', (_e, contents) => {
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  contents.on('will-navigate', (e) => e.preventDefault());
});

async function init(): Promise<void> {
  Menu.setApplicationMenu(null);

  // API keys are encrypted with the OS keychain (DPAPI on Windows) when available
  const codec = (await safeStorage.isAsyncEncryptionAvailable())
    ? {
        encrypt: async (s: string) => (await safeStorage.encryptStringAsync(s)).toString('base64'),
        decrypt: async (s: string) =>
          (await safeStorage.decryptStringAsync(Buffer.from(s, 'base64'))).result,
      }
    : undefined;
  store = await SettingsStore.open(path.join(app.getPath('userData'), 'settings.json'), codec);
  const settings = store.get();

  service = new ChatService(settings, {
    fetch: (url, init) => net.fetch(url, init),
    findLog: findConsoleLog,
  });
  service.on('message', (m: ChatMessage) => broadcast('chat:message', m));
  service.on('status', (s) => {
    broadcast('status', s);
    updateTray();
  });

  overlay = createOverlayWindow(settings);
  bubble = createBubbleWindow(settings);
  panel = createPanelWindow();
  panel.on('close', (e) => {
    if (!quitting) {
      e.preventDefault();
      panel?.hide();
    }
  });
  panel.on('focus', refreshVisibility);
  panel.on('blur', () => {
    // pick up the new foreground window right away instead of on the next poll
    foreground?.check();
    refreshVisibility();
  });
  overlay.once('ready-to-show', refreshVisibility);
  bubble.once('ready-to-show', refreshVisibility);

  const query = windowsTitleQuery();
  if (query) {
    foreground = new ForegroundWatcher(query);
    foreground.on('change', refreshVisibility);
    foreground.start();
  }
  overlay.on('moved', () => {
    if (!overlay || !editMode) return;
    const b = overlay.getBounds();
    store.update({ overlay: { bounds: b } });
  });

  // some borderless games push themselves above other topmost windows
  setInterval(() => {
    for (const w of [overlay, bubble]) {
      if (w && !w.isDestroyed() && w.isVisible()) w.moveTop();
    }
  }, 3000).unref();

  createTray();
  registerIpc();
  registerHotkeys(settings);
  applyLoginItem(settings);

  store.on('change', (next: Settings, prev: Settings) => onSettingsChanged(next, prev));

  await service.start();

  // started by hand (not at login): show the panel so it's obvious the app is running
  if (!process.argv.includes('--hidden')) showPanel();
}

function onSettingsChanged(next: Settings, prev: Settings): void {
  broadcast('settings', next);
  void service.applySettings(next);

  if (overlay) {
    const o = next.overlay;
    const p = prev.overlay;
    if (
      o.width !== p.width ||
      o.fontSize !== p.fontSize ||
      o.maxMessages !== p.maxMessages ||
      o.showOriginal !== p.showOriginal
    ) {
      overlay.setBounds(overlayBounds(o));
    }
  }
  refreshVisibility();
  if (JSON.stringify(next.hotkeys) !== JSON.stringify(prev.hotkeys)) registerHotkeys(next);
  if (next.startWithWindows !== prev.startWithWindows) applyLoginItem(next);
  updateTray();
}

function broadcast(channel: string, payload: unknown): void {
  for (const w of [overlay, bubble, panel]) {
    if (w && !w.isDestroyed()) w.webContents.send(channel, payload);
  }
}

function showPanel(): void {
  if (!panel) return;
  if (!panel.isVisible()) placePanel(panel, bubble);
  panel.show();
  panel.moveTop();
  panel.focus();
}

function togglePanel(): void {
  if (panel?.isVisible() && panel.isFocused()) panel.hide();
  else showPanel();
}

function toggleOverlay(): void {
  const enabled = !store.get().overlay.enabled;
  store.update({ overlay: { enabled } });
}

function setEditMode(on: boolean): void {
  if (!overlay || editMode === on) return;
  editMode = on;
  overlay.setIgnoreMouseEvents(!on);
  overlay.setFocusable(on);
  refreshVisibility();
  if (on) {
    overlay.show();
    overlay.focus();
  }
  broadcast('overlay:edit', on);
}

// With "only in game" on, overlay and button are shown while CS2 or our own panel is the
// active window. Without foreground detection (other platforms) they always show.
function refreshVisibility(): void {
  if (!store) return;
  const s = store.get();
  const ours = BrowserWindow.getFocusedWindow() !== null;
  const inGame = !foreground || foreground.gameActive || ours || !s.overlay.onlyInGame;
  setVisible(overlay, editMode || (s.overlay.enabled && inGame));
  setVisible(bubble, s.bubble.enabled && inGame);
}

function setVisible(win: BrowserWindow | null, visible: boolean): void {
  if (!win || win.isDestroyed()) return;
  if (visible && !win.isVisible()) win.showInactive();
  else if (!visible && win.isVisible()) win.hide();
}

function registerHotkeys(s: Settings): void {
  globalShortcut.unregisterAll();
  const bind = (accel: string, fn: () => void) => {
    if (!accel) return;
    try {
      if (!globalShortcut.register(accel, fn)) console.warn(`hotkey ${accel} is taken`);
    } catch {
      console.warn(`invalid hotkey ${accel}`);
    }
  };
  bind(s.hotkeys.toggleOverlay, toggleOverlay);
  bind(s.hotkeys.openPanel, togglePanel);
}

function applyLoginItem(s: Settings): void {
  // in dev this would register the bare electron binary
  if (!app.isPackaged || process.platform !== 'win32') return;
  app.setLoginItemSettings({ openAtLogin: s.startWithWindows, args: ['--hidden'] });
}

function createTray(): void {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  tray = new Tray(icon);
  tray.on('click', () => togglePanel());
  updateTray();
}

function updateTray(): void {
  if (!tray || !store) return;
  const s = store.get();
  const status = service?.getStatus();
  const state =
    status?.log === 'watching'
      ? 'reading console.log'
      : status?.log === 'waiting'
        ? 'waiting for CS2'
        : 'console.log not set';
  tray.setToolTip(`CS2Speak - ${state}`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open CS2Speak', click: () => showPanel() },
      { type: 'separator' },
      {
        label: 'Show overlay',
        type: 'checkbox',
        checked: s.overlay.enabled,
        click: () => toggleOverlay(),
      },
      {
        label: 'Show floating button',
        type: 'checkbox',
        checked: s.bubble.enabled,
        click: () => store.update({ bubble: { enabled: !store.get().bubble.enabled } }),
      },
      { label: 'Move overlay', click: () => setEditMode(true) },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() },
    ]),
  );
}

const testLines: ChatLine[] = [
  { channel: 'all', player: 'CS2Speak', text: '¡Buena suerte a todos!', dead: false },
  {
    channel: 'ct',
    player: 'CS2Speak',
    text: 'два на б, помогите',
    dead: false,
    location: 'B Site',
  },
];
let testId = -1;

function sendTestMessages(): void {
  const translations = ['Good luck, everyone!', 'two on B, help'];
  testLines.forEach((line, i) => {
    const m: ChatMessage = {
      ...line,
      id: testId--,
      time: Date.now(),
      state: 'done',
      translated: translations[i],
      sourceLang: i === 0 ? 'es' : 'ru',
    };
    overlay?.webContents.send('chat:message', m);
  });
}

function registerIpc(): void {
  ipcMain.handle('app:version', () => app.getVersion());
  ipcMain.handle('settings:get', () => store.get());
  ipcMain.handle('settings:update', (_e, patch: DeepPartial<Settings>) => store.update(patch));
  ipcMain.handle('status:get', () => service.getStatus());
  ipcMain.handle('chat:history', () => service.getHistory());
  ipcMain.handle('log:detect', () => findConsoleLog());

  ipcMain.handle('log:browse', async () => {
    const opts = {
      title: 'Select CS2 console.log',
      properties: ['openFile' as const],
      filters: [
        { name: 'console.log', extensions: ['log'] },
        { name: 'All files', extensions: ['*'] },
      ],
    };
    const res = panel
      ? await dialog.showOpenDialog(panel, opts)
      : await dialog.showOpenDialog(opts);
    return res.canceled ? null : (res.filePaths[0] ?? null);
  });

  ipcMain.handle('reply:preview', async (_e, text: string, lang: string) => {
    try {
      return { ok: true, text: await service.translateText(text, resolveReplyLang(lang)) };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  ipcMain.handle('reply:write', async (_e, text: string, lang: string, team: boolean) => {
    try {
      const translated = await service.translateText(text, resolveReplyLang(lang));
      const logPath = store.get().logPath || service.getStatus().logPath;
      const file = await writeReplyCfg(logPath, translated, team);
      return { ok: true, translated, file };
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  });

  ipcMain.on('overlay:edit', (_e, on: boolean) => setEditMode(Boolean(on)));
  ipcMain.on('overlay:test', () => sendTestMessages());

  ipcMain.on('bubble:drag', (_e, dx: number, dy: number) => {
    if (!bubble || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const [x = 0, y = 0] = bubble.getPosition();
    bubble.setPosition(Math.round(x + dx), Math.round(y + dy));
  });
  ipcMain.on('bubble:drag-end', () => {
    if (!bubble) return;
    const [x = 0, y = 0] = bubble.getPosition();
    store.update({ bubble: { position: { x, y } } });
  });
  ipcMain.on('bubble:click', () => togglePanel());

  ipcMain.on('panel:close', () => panel?.hide());
  ipcMain.on('app:quit', () => app.quit());
  ipcMain.on('app:repo', () => void shell.openExternal(homepage));
}

function resolveReplyLang(lang: string): string {
  if (lang !== 'auto') return lang;
  return service.lastLanguage() ?? 'en';
}
