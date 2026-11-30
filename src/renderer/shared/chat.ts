import type { ChatMessage } from '../../shared/types';
import { h } from './dom';

const TAGS: Record<ChatMessage['channel'], string> = { all: 'ALL', ct: 'CT', t: 'T', spec: 'SPEC' };

export function channelTag(m: ChatMessage): HTMLSpanElement {
  return h('span', `tag tag-${m.channel}`, TAGS[m.channel]);
}

export function playerLine(m: ChatMessage): HTMLSpanElement {
  return h(
    'span',
    'who',
    channelTag(m),
    m.dead ? h('span', 'dead', 'DEAD') : null,
    h('span', `name name-${m.channel}`, m.player),
    m.location ? h('span', 'loc', `@ ${m.location}`) : null,
  );
}
