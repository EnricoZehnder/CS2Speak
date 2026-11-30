import { LANGUAGES, languageName } from '../../shared/languages';
import type { ChatMessage, DeepPartial, Settings, Status } from '../../shared/types';
import { api } from '../shared/api';
import { playerLine } from '../shared/chat';
import { $, $$, h } from '../shared/dom';
import { acceleratorFromEvent, displayAccelerator } from './hotkeys';

let settings: Settings;
let status: Status = { log: 'no-path', logPath: '' };
const history = new Map<number, HTMLElement>();
const MAX_HISTORY = 100;

// tabs

function showTab(name: string): void {
  for (const t of $$('.tab')) t.classList.toggle('active', t.dataset.tab === name);
  for (const p of $$('.page')) p.classList.toggle('active', p.id === `tab-${name}`);
}

for (const t of $$('.tab')) t.addEventListener('click', () => showTab(t.dataset.tab ?? 'chat'));

// settings form, bound through data-key="path.to.value"

function getPath(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], obj);
}

function patchFor(path: string, value: unknown): DeepPartial<Settings> {
  const keys = path.split('.');
  const patch: Record<string, unknown> = {};
  let cur = patch;
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value;
    else cur = cur[k] = {};
  });
  return patch as DeepPartial<Settings>;
}

type Input = HTMLInputElement | HTMLSelectElement;

function readInput(el: Input): unknown {
  if (el instanceof HTMLInputElement) {
    if (el.type === 'checkbox') return el.checked;
    if (el.type === 'range') return Number(el.value);
  }
  return el.value;
}

function writeInput(el: Input, value: unknown): void {
  if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = Boolean(value);
  // don't fight the user while they type
  else if (document.activeElement !== el || el.type === 'range') el.value = String(value ?? '');
}

function formatOutput(out: HTMLOutputElement, value: unknown): void {
  const unit = out.dataset.unit ?? '';
  out.value = unit === '%' ? `${Math.round(Number(value) * 100)}%` : `${String(value)}${unit}`;
}

for (const el of $$<Input>('[data-key]')) {
  const key = el.dataset.key!;
  const live = el instanceof HTMLInputElement && el.type === 'range';
  el.addEventListener(live ? 'input' : 'change', () => {
    const value = readInput(el);
    const out = document.querySelector<HTMLOutputElement>(`output[data-for="${key}"]`);
    if (out) formatOutput(out, value);
    void api.updateSettings(patchFor(key, value));
  });
}

function fillLanguages(select: HTMLSelectElement, auto = false): void {
  select.replaceChildren();
  if (auto) select.append(new Option('Language of the last message', 'auto'));
  for (const l of LANGUAGES) select.append(new Option(l.name, l.code));
}

fillLanguages($<HTMLSelectElement>('[data-key="targetLang"]'));
fillLanguages($<HTMLSelectElement>('#reply-lang'), true);

function applySettings(s: Settings): void {
  settings = s;
  for (const el of $$<Input>('[data-key]')) writeInput(el, getPath(s, el.dataset.key!));
  for (const out of $$<HTMLOutputElement>('output[data-for]')) {
    formatOutput(out, getPath(s, out.dataset.for!));
  }
  for (const el of $$('[data-provider]')) el.hidden = el.dataset.provider !== s.provider;
  for (const el of $$<HTMLInputElement>('[data-hotkey]')) {
    if (!el.classList.contains('recording')) {
      el.value = displayAccelerator(String(getPath(s, el.dataset.hotkey!) ?? '')) || 'Not set';
    }
  }
  $('#bind-cmd').textContent = `bind "${s.reply.bindKey}" "exec cs2speak_reply"`;
  $('#bind-cmd').dataset.copy = $('#bind-cmd').textContent ?? '';
  renderStatus();
}

// hotkey capture

for (const el of $$<HTMLInputElement>('[data-hotkey]')) {
  const key = el.dataset.hotkey!;
  const stop = () => {
    el.classList.remove('recording');
    applySettings(settings);
  };
  el.addEventListener('focus', () => {
    el.classList.add('recording');
    el.value = 'Press keys...';
  });
  el.addEventListener('blur', stop);
  el.addEventListener('keydown', (e) => {
    e.preventDefault();
    if (e.key === 'Escape') return el.blur();
    if (e.key === 'Backspace' || e.key === 'Delete') {
      void api.updateSettings(patchFor(key, ''));
      return el.blur();
    }
    const accel = acceleratorFromEvent(e);
    if (!accel) return;
    void api.updateSettings(patchFor(key, accel));
    el.blur();
  });
}

// status

function renderStatus(): void {
  const pill = $('#status');
  const label = $('span', pill);
  let cls: string;
  let text: string;
  switch (status.log) {
    case 'watching':
      cls = status.translateError ? 'err' : 'ok';
      text = status.translateError ? 'Translation error' : 'Reading chat';
      break;
    case 'waiting':
      cls = 'warn';
      text = 'Waiting for CS2';
      break;
    case 'error':
      cls = 'err';
      text = 'Can’t read console.log';
      break;
    default:
      cls = 'warn';
      text = 'Setup needed';
  }
  pill.className = `pill ${cls}`;
  label.textContent = text;
  pill.title = status.translateError ?? status.message ?? status.logPath;

  const setup = $('#setup');
  setup.hidden = status.log === 'watching';
  $('#setup-title').textContent =
    status.log === 'waiting' ? 'Waiting for CS2 to write chat' : 'Let’s find your CS2 chat';

  const hint = $('#log-hint');
  if (status.log === 'no-path') {
    hint.textContent = 'CS2 not found in your Steam libraries. Pick console.log manually.';
  } else if (status.log === 'waiting') {
    hint.textContent = `${status.logPath} doesn't exist yet. Start CS2 with -condebug.`;
  } else if (status.log === 'error') {
    hint.textContent = status.message ?? 'Could not read the file.';
  } else {
    hint.textContent = settings?.logPath ? 'Reading this file.' : `Found: ${status.logPath}`;
  }
  const logInput = $<HTMLInputElement>('#log-path');
  logInput.placeholder =
    status.logPath && !settings?.logPath ? status.logPath : 'Detected automatically';

  renderReplyLangLabel();
}

// chat history

function timeLabel(t: number): string {
  return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderEntry(m: ChatMessage): HTMLElement {
  const head = h('div', 'entry-head', playerLine(m), h('time', '', timeLabel(m.time)));
  const el = h('div', `entry ${m.state}`, head);

  if (m.state === 'done' && m.translated) {
    el.append(
      h('div', 'text', m.translated),
      h('div', 'orig', m.sourceLang ? h('b', '', m.sourceLang.toUpperCase()) : null, m.text),
    );
    if (m.sourceLang) el.title = `Translated from ${languageName(m.sourceLang)}`;
  } else {
    el.append(h('div', 'text', m.text));
    if (m.state === 'pending') el.append(h('div', 'orig', 'Translating...'));
    if (m.state === 'error') el.append(h('div', 'orig', m.error ?? 'Translation failed'));
  }
  return el;
}

function addMessage(m: ChatMessage): void {
  if (m.id < 0) return;
  const el = renderEntry(m);
  const existing = history.get(m.id);
  if (existing) existing.replaceWith(el);
  else $('#history').prepend(el);
  history.set(m.id, el);

  while (history.size > MAX_HISTORY) {
    const [oldest] = history.keys();
    history.get(oldest!)?.remove();
    history.delete(oldest!);
  }
  $('#history-empty').hidden = history.size > 0;
  renderReplyLangLabel();
}

// reply

let lastSourceLang: string | undefined;

function renderReplyLangLabel(): void {
  const auto = $<HTMLSelectElement>('#reply-lang').options[0];
  if (auto && lastSourceLang) {
    auto.text = `Language of the last message (${languageName(lastSourceLang)})`;
  }
}

function trackLanguage(m: ChatMessage): void {
  if (m.state === 'done' && m.sourceLang) lastSourceLang = m.sourceLang;
}

function showResult(content: Node[], error = false): void {
  const box = $('#reply-result');
  box.hidden = false;
  box.className = `result${error ? ' err' : ''}`;
  box.replaceChildren(...content);
}

async function runReply(save: boolean): Promise<void> {
  const text = $<HTMLTextAreaElement>('#reply-text').value.trim();
  if (!text) return;
  const lang = $<HTMLSelectElement>('#reply-lang').value;
  const team = $<HTMLInputElement>('#reply-team').checked;
  const buttons = [$<HTMLButtonElement>('#reply-preview'), $<HTMLButtonElement>('#reply-save')];
  buttons.forEach((b) => (b.disabled = true));
  try {
    if (save) {
      const r = await api.writeReply(text, lang, team);
      if (!r.ok) return showResult([h('span', '', r.error ?? 'Failed')], true);
      showResult([
        h('small', '', `Saved. Press ${settings.reply.bindKey} in CS2 to send:`),
        h('span', '', r.translated ?? ''),
      ]);
    } else {
      const r = await api.previewReply(text, lang);
      if (!r.ok) return showResult([h('span', '', r.error ?? 'Failed')], true);
      showResult([h('small', '', 'Preview'), h('span', '', r.text ?? '')]);
    }
  } finally {
    buttons.forEach((b) => (b.disabled = false));
  }
}

$('#reply-preview').addEventListener('click', () => void runReply(false));
$('#reply-save').addEventListener('click', () => void runReply(true));
$('#reply-text').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void runReply(true);
});

// misc actions

let toastTimer: number | undefined;
function toast(text: string): void {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 1800);
}

document.addEventListener('click', (e) => {
  const code = (e.target as HTMLElement).closest<HTMLElement>('code.copy');
  if (!code) return;
  const text = code.dataset.copy ?? code.textContent ?? '';
  void navigator.clipboard.writeText(text).then(() => toast('Copied to clipboard'));
});

$('#detect').addEventListener('click', async () => {
  const found = await api.detectLogPath();
  if (found) {
    await api.updateSettings({ logPath: found });
    toast('Found CS2');
  } else {
    toast('CS2 not found, use Browse');
  }
});

$('#browse').addEventListener('click', async () => {
  const file = await api.browseLogPath();
  if (file) await api.updateSettings({ logPath: file });
});

$('#move-overlay').addEventListener('click', () => api.setEditMode(true));
$('#test-overlay').addEventListener('click', () => api.testOverlay());
$('#close').addEventListener('click', () => api.closePanel());
$('#repo').addEventListener('click', () => api.openRepo());
$('#quit').addEventListener('click', () => api.quit());
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !(e.target as HTMLElement).classList.contains('hotkey'))
    api.closePanel();
});

// startup

api.onSettings(applySettings);
api.onStatus((s) => {
  status = s;
  renderStatus();
});
api.onMessage((m) => {
  trackLanguage(m);
  addMessage(m);
});

void (async () => {
  const [s, st, past, version] = await Promise.all([
    api.getSettings(),
    api.getStatus(),
    api.getHistory(),
    api.getVersion(),
  ]);
  status = st;
  applySettings(s);
  past.forEach((m) => {
    trackLanguage(m);
    addMessage(m);
  });
  $('#history-empty').hidden = history.size > 0;
  $('#version').textContent = `v${version}`;
})();
