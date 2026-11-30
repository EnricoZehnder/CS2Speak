import type { ChatMessage } from '../../shared/types';
import { h } from './dom';

// Same layout as the in-game chat: [prefix] name @ location: text
export function chatLine(m: ChatMessage, text: string): HTMLDivElement {
  return h(
    'div',
    'main',
    m.dead ? h('span', 'prefix dead', '*DEAD*') : null,
    m.channel === 'all' ? h('span', 'prefix', '[ALL]') : null,
    m.channel === 'spec' ? h('span', 'prefix', '[SPEC]') : null,
    h('span', `name ch-${m.channel}`, m.player),
    m.location ? h('span', 'loc', `@ ${m.location}`) : null,
    h('span', 'colon', ':'),
    h('span', 'text', text),
  );
}

export function originalLine(m: ChatMessage): HTMLDivElement | null {
  if (m.state === 'done' && m.translated) {
    return h(
      'div',
      'orig',
      m.sourceLang ? h('span', 'lang', m.sourceLang.toUpperCase()) : null,
      h('span', '', m.text),
    );
  }
  if (m.state === 'error') return h('div', 'orig err', `not translated, ${m.error ?? 'error'}`);
  return null;
}

export function displayText(m: ChatMessage): string {
  return m.state === 'done' && m.translated ? m.translated : m.text;
}
