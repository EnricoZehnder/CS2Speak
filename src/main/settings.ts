import { LANGUAGES } from '../shared/languages';
import type { DeepPartial, ProviderId, Settings } from '../shared/types';

export const DEFAULT_SETTINGS: Settings = {
  logPath: '',
  targetLang: 'en',
  provider: 'google',
  deeplKey: '',
  libreUrl: 'https://libretranslate.com',
  libreKey: '',
  ownName: '',
  translateAll: true,
  translateTeam: true,
  showSameLanguage: false,
  overlay: {
    enabled: true,
    bounds: null,
    fontSize: 16,
    width: 520,
    opacity: 0.35,
    lifetime: 12,
    maxMessages: 6,
    showOriginal: true,
    stackFrom: 'bottom',
    onlyInGame: true,
  },
  bubble: {
    enabled: true,
    position: null,
  },
  hotkeys: {
    toggleOverlay: 'CommandOrControl+Shift+F9',
    openPanel: 'CommandOrControl+Shift+F10',
  },
  reply: {
    lang: 'auto',
    bindKey: 'F8',
  },
  startWithWindows: false,
};

const PROVIDERS: ProviderId[] = ['google', 'deepl', 'libre'];

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function mergeDeep<T>(base: T, patch: unknown): T {
  if (!isObject(base) || !isObject(patch)) return (patch === undefined ? base : patch) as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    if (!(k in out) || v === undefined) continue;
    const cur = out[k];
    out[k] = isObject(cur) && isObject(v) ? mergeDeep(cur, v) : v;
  }
  return out as T;
}

function num(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function str(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}

function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function lang(v: unknown, fallback: string, allowAuto = false): string {
  if (allowAuto && v === 'auto') return 'auto';
  return LANGUAGES.some((l) => l.code === v) ? (v as string) : fallback;
}

// Clamp and type-check everything so a hand-edited or old settings file can't break the app.
export function normalizeSettings(input: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const s = mergeDeep(d, isObject(input) ? input : {});
  const o = isObject(s.overlay) ? s.overlay : d.overlay;
  const b = o.bounds;
  const bubble = isObject(s.bubble) ? s.bubble : d.bubble;
  const hotkeys = isObject(s.hotkeys) ? s.hotkeys : d.hotkeys;
  const reply = isObject(s.reply) ? s.reply : d.reply;

  return {
    logPath: str(s.logPath, d.logPath).trim(),
    targetLang: lang(s.targetLang, d.targetLang),
    provider: PROVIDERS.includes(s.provider) ? s.provider : d.provider,
    deeplKey: str(s.deeplKey, ''),
    libreUrl: str(s.libreUrl, d.libreUrl),
    libreKey: str(s.libreKey, ''),
    ownName: str(s.ownName, ''),
    translateAll: bool(s.translateAll, d.translateAll),
    translateTeam: bool(s.translateTeam, d.translateTeam),
    showSameLanguage: bool(s.showSameLanguage, d.showSameLanguage),
    overlay: {
      enabled: bool(o.enabled, d.overlay.enabled),
      bounds:
        isObject(b) && [b.x, b.y, b.width, b.height].every((n) => Number.isFinite(n))
          ? { x: b.x, y: b.y, width: b.width, height: b.height }
          : null,
      fontSize: num(o.fontSize, 11, 32, d.overlay.fontSize),
      width: num(o.width, 280, 1200, d.overlay.width),
      opacity: num(o.opacity, 0, 1, d.overlay.opacity),
      lifetime: num(o.lifetime, 3, 120, d.overlay.lifetime),
      maxMessages: Math.round(num(o.maxMessages, 1, 20, d.overlay.maxMessages)),
      showOriginal: bool(o.showOriginal, d.overlay.showOriginal),
      stackFrom: o.stackFrom === 'top' ? 'top' : 'bottom',
      onlyInGame: bool(o.onlyInGame, d.overlay.onlyInGame),
    },
    bubble: {
      enabled: bool(bubble.enabled, d.bubble.enabled),
      position:
        isObject(bubble.position) &&
        Number.isFinite(bubble.position.x) &&
        Number.isFinite(bubble.position.y)
          ? { x: bubble.position.x, y: bubble.position.y }
          : null,
    },
    hotkeys: {
      toggleOverlay: str(hotkeys.toggleOverlay, d.hotkeys.toggleOverlay),
      openPanel: str(hotkeys.openPanel, d.hotkeys.openPanel),
    },
    reply: {
      lang: lang(reply.lang, d.reply.lang, true),
      bindKey: str(reply.bindKey, d.reply.bindKey).trim() || d.reply.bindKey,
    },
    startWithWindows: bool(s.startWithWindows, d.startWithWindows),
  };
}

export function applyPatch(current: Settings, patch: DeepPartial<Settings>): Settings {
  return normalizeSettings(mergeDeep(current, patch));
}
