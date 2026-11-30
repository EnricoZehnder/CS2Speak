import { BrowserWindow, screen, type Rectangle } from 'electron';
import path from 'node:path';
import type { OverlaySettings, Settings } from '../shared/types';

const PRELOAD = path.join(__dirname, 'preload.js');
export const BUBBLE_SIZE = 64;
const PANEL_WIDTH = 460;
const PANEL_HEIGHT = 680;

function page(name: string): string {
  return path.join(__dirname, 'renderer', name, 'index.html');
}

const webPreferences = {
  preload: PRELOAD,
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  spellcheck: false,
  backgroundThrottling: false,
};

export function overlayHeight(o: OverlaySettings): number {
  const perMessage = o.fontSize * (o.showOriginal ? 3.4 : 2.2) + 10;
  return Math.round(Math.min(1000, Math.max(160, perMessage * o.maxMessages + 60)));
}

function visibleOnSomeDisplay(r: { x: number; y: number; width: number; height: number }) {
  return screen.getAllDisplays().some(({ workArea: a }) => {
    const ix = Math.min(r.x + r.width, a.x + a.width) - Math.max(r.x, a.x);
    const iy = Math.min(r.y + r.height, a.y + a.height) - Math.max(r.y, a.y);
    return ix > 60 && iy > 40;
  });
}

export function overlayBounds(o: OverlaySettings): Rectangle {
  const width = Math.round(o.width);
  const height = overlayHeight(o);
  if (o.bounds && visibleOnSomeDisplay({ ...o.bounds, width, height })) {
    return { x: Math.round(o.bounds.x), y: Math.round(o.bounds.y), width, height };
  }
  // default: left edge, above where the in-game chat box sits
  const a = screen.getPrimaryDisplay().workArea;
  return {
    x: a.x + 24,
    y: Math.round(a.y + a.height * 0.62 - height),
    width,
    height,
  };
}

export function createOverlayWindow(settings: Settings): BrowserWindow {
  const win = new BrowserWindow({
    ...overlayBounds(settings.overlay),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    title: 'CS2Speak Overlay',
    webPreferences,
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true);
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void win.loadFile(page('overlay'));
  win.once('ready-to-show', () => {
    if (settings.overlay.enabled) win.showInactive();
  });
  return win;
}

function defaultBubblePosition(): { x: number; y: number } {
  const a = screen.getPrimaryDisplay().workArea;
  return { x: a.x + a.width - BUBBLE_SIZE - 16, y: Math.round(a.y + a.height * 0.55) };
}

export function createBubbleWindow(settings: Settings): BrowserWindow {
  let pos = settings.bubble.position ?? defaultBubblePosition();
  if (!visibleOnSomeDisplay({ ...pos, width: BUBBLE_SIZE, height: BUBBLE_SIZE })) {
    pos = defaultBubblePosition();
  }
  const win = new BrowserWindow({
    ...pos,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    focusable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: true,
    title: 'CS2Speak',
    webPreferences,
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  void win.loadFile(page('bubble'));
  win.once('ready-to-show', () => {
    if (settings.bubble.enabled) win.showInactive();
  });
  return win;
}

export function createPanelWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: PANEL_WIDTH,
    height: PANEL_HEIGHT,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    backgroundColor: '#121419',
    title: 'CS2Speak',
    webPreferences,
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  void win.loadFile(page('settings'));
  return win;
}

// Place the panel next to the floating button, or centered if there's no room.
export function placePanel(panel: BrowserWindow, anchor: BrowserWindow | null): void {
  const display = anchor
    ? screen.getDisplayMatching(anchor.getBounds())
    : screen.getPrimaryDisplay();
  const a = display.workArea;
  let x = Math.round(a.x + (a.width - PANEL_WIDTH) / 2);
  let y = Math.round(a.y + (a.height - PANEL_HEIGHT) / 2);

  if (anchor?.isVisible()) {
    const b = anchor.getBounds();
    const left = b.x - PANEL_WIDTH - 8;
    const right = b.x + b.width + 8;
    if (left >= a.x) x = left;
    else if (right + PANEL_WIDTH <= a.x + a.width) x = right;
    y = Math.round(b.y + b.height / 2 - PANEL_HEIGHT / 2);
  }
  y = Math.min(Math.max(y, a.y + 8), a.y + a.height - PANEL_HEIGHT - 8);
  panel.setPosition(x, y);
}
