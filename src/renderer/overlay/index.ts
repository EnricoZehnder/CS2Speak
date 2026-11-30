import { languageName } from '../../shared/languages';
import type { ChatMessage, Settings } from '../../shared/types';
import { showInOverlay } from '../../shared/visibility';
import { api } from '../shared/api';
import { $, h } from '../shared/dom';
import { playerLine } from '../shared/chat';

interface Item {
  el: HTMLElement;
  timer: number | undefined;
}

const feed = $('#feed');
const items = new Map<number, Item>();
let settings: Settings | null = null;

const SAMPLE: ChatMessage[] = [
  {
    id: -1001,
    time: 0,
    channel: 'all',
    player: 'player',
    text: 'Bonne chance à tous',
    translated: 'Good luck to everyone',
    sourceLang: 'fr',
    dead: false,
    state: 'done',
  },
  {
    id: -1002,
    time: 0,
    channel: 't',
    player: 'teammate',
    text: 'vamos todos al B',
    translated: "let's all go B",
    sourceLang: 'es',
    location: 'Outside Long',
    dead: false,
    state: 'done',
  },
];

function render(m: ChatMessage): HTMLElement {
  const translated = m.state === 'done' && m.translated ? m.translated : m.text;
  const el = h(
    'div',
    `msg${m.state === 'error' ? ' error' : ''}`,
    playerLine(m),
    h('span', 'text', translated),
  );

  if (m.state === 'done' && m.translated) {
    el.append(
      h('div', 'orig', m.sourceLang ? h('span', 'lang', m.sourceLang.toUpperCase()) : null, m.text),
    );
    if (m.sourceLang) el.title = languageName(m.sourceLang);
  } else if (m.state === 'error') {
    el.append(h('div', 'orig', 'not translated: ', m.error ?? 'error'));
  }
  return el;
}

function remove(id: number): void {
  const item = items.get(id);
  if (!item) return;
  window.clearTimeout(item.timer);
  items.delete(id);
  item.el.remove();
}

function fadeOut(id: number): void {
  const item = items.get(id);
  if (!item) return;
  item.el.classList.add('leaving');
  item.timer = window.setTimeout(() => remove(id), 650);
}

function upsert(m: ChatMessage): void {
  if (!settings) return;
  if (!showInOverlay(m, settings.showSameLanguage)) {
    remove(m.id);
    return;
  }

  const el = render(m);
  const existing = items.get(m.id);
  if (existing) {
    existing.el.replaceWith(el);
    existing.el = el;
    return;
  }

  feed.append(el);
  const item: Item = { el, timer: undefined };
  items.set(m.id, item);
  // edit-mode samples stay until edit mode ends
  if (m.id > -1000) {
    item.timer = window.setTimeout(() => fadeOut(m.id), settings.overlay.lifetime * 1000);
  }
  trim();
}

function trim(): void {
  if (!settings) return;
  const ids = [...items.keys()];
  const extra = ids.length - settings.overlay.maxMessages;
  for (let i = 0; i < extra; i++) remove(ids[i]!);
}

function apply(s: Settings): void {
  settings = s;
  const root = document.documentElement.style;
  root.setProperty('--font-size', `${s.overlay.fontSize}px`);
  root.setProperty('--bg-alpha', String(s.overlay.opacity));
  document.body.classList.toggle('from-top', s.overlay.stackFrom === 'top');
  document.body.classList.toggle('no-original', !s.overlay.showOriginal);
  trim();
}

function setEditing(on: boolean): void {
  document.body.classList.toggle('editing', on);
  if (on && items.size === 0) SAMPLE.forEach(upsert);
  if (!on) SAMPLE.forEach((m) => remove(m.id));
}

$('#done').addEventListener('click', () => api.setEditMode(false));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Enter') api.setEditMode(false);
});

api.onSettings(apply);
api.onMessage(upsert);
api.onEditMode(setEditing);
void api.getSettings().then(apply);
