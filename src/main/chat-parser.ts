import type { Channel, ChatLine } from '../shared/types';

// CS2 writes chat to console.log like this (\u200e is an invisible LTR mark):
//   [ALL] name\u200e: text
//   [CT] name\u200e\ufe6bBombsite A: text
//   [T] name\u200e [DEAD]: text
// Newer builds prefix lines with "MM/DD HH:MM:SS".

const TIMESTAMP = /^\d{2}\/\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?\s+/;
const TAG = /^\[(ALL|CT|T|SPEC)\]\s+(.*)$/;
const AFTER_NAME = /^(\s*\[DEAD\])?(?:\s*[\ufe6b@]\s*([^:]*?))?\s*:\s?(.*)$/;
const NO_MARKER = /^(.+?)(\s*\[DEAD\])?(?:\s*[\ufe6b@]\s*([^:]+?))?\s*:\s(.*)$/;
const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

const CHANNELS: Record<string, Channel> = { ALL: 'all', CT: 'ct', T: 't', SPEC: 'spec' };

export function parseChatLine(raw: string): ChatLine | null {
  const line = raw.replace(/\r$/, '').replace(TIMESTAMP, '');
  const tag = TAG.exec(line);
  if (!tag) return null;

  const channel = CHANNELS[tag[1]!]!;
  const rest = tag[2]!;

  let player: string;
  let dead: string | undefined;
  let location: string | undefined;
  let text: string;

  const marker = rest.indexOf('\u200e');
  if (marker > 0) {
    const m = AFTER_NAME.exec(rest.slice(marker + 1));
    if (!m) return null;
    player = rest.slice(0, marker);
    [, dead, location, text = ''] = m;
  } else {
    const m = NO_MARKER.exec(rest);
    if (!m) return null;
    [, player = '', dead, location, text = ''] = m;
  }

  player = clean(player);
  text = clean(text);
  if (!player || !text) return null;

  const result: ChatLine = { channel, player, text, dead: Boolean(dead) };
  const loc = location ? clean(location) : '';
  if (loc) result.location = loc;
  return result;
}

function clean(s: string): string {
  return s.replace(INVISIBLE, '').trim();
}

export function isOwnMessage(line: ChatLine, ownName: string): boolean {
  const own = clean(ownName).toLowerCase();
  return own.length > 0 && line.player.toLowerCase() === own;
}
