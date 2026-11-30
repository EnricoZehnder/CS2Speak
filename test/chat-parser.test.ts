import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isOwnMessage, parseChatLine } from '../src/main/chat-parser';

const LRM = String.fromCharCode(0x200e);
const AT = String.fromCharCode(0xfe6b);

describe('parseChatLine', () => {
  it('parses all chat', () => {
    expect(parseChatLine(`[ALL] Kenny${LRM}: hola amigos`)).toEqual({
      channel: 'all',
      player: 'Kenny',
      text: 'hola amigos',
      dead: false,
    });
  });

  it('parses team chat with a location', () => {
    expect(parseChatLine(`[CT] s1mple${LRM}${AT}Bombsite B: два на б`)).toEqual({
      channel: 'ct',
      player: 's1mple',
      text: 'два на б',
      dead: false,
      location: 'Bombsite B',
    });
  });

  it('parses dead players', () => {
    const line = parseChatLine(`[T] ropz${LRM} [DEAD]${AT}T Spawn: nice try`);
    expect(line).toMatchObject({ channel: 't', player: 'ropz', dead: true, location: 'T Spawn' });
    expect(line?.text).toBe('nice try');
  });

  it('strips the timestamp prefix', () => {
    expect(parseChatLine(`11/30 19:42:01  [ALL] Kenny${LRM}: gg`)).toMatchObject({
      player: 'Kenny',
      text: 'gg',
    });
  });

  it('keeps colons inside the message', () => {
    expect(parseChatLine(`[ALL] Kenny${LRM}: note: rush b at 1:30`)?.text).toBe(
      'note: rush b at 1:30',
    );
  });

  it('handles names with colons and brackets when the marker is present', () => {
    expect(parseChatLine(`[ALL] [GER] Dr: Who${LRM}: hallo`)).toMatchObject({
      player: '[GER] Dr: Who',
      text: 'hallo',
    });
  });

  it('falls back when the invisible marker is missing', () => {
    expect(parseChatLine('[ALL] Kenny: bonjour')).toMatchObject({
      player: 'Kenny',
      text: 'bonjour',
    });
    expect(parseChatLine('[CT] Kenny @ Mid: ok')).toMatchObject({ location: 'Mid', text: 'ok' });
    expect(parseChatLine('[T] Kenny [DEAD]: rip')).toMatchObject({ dead: true, text: 'rip' });
  });

  it('handles CRLF line endings', () => {
    expect(parseChatLine(`[ALL] Kenny${LRM}: hi\r`)?.text).toBe('hi');
  });

  it('ignores everything that is not chat', () => {
    for (const line of [
      'Connected to =[A:1:123:456]:0',
      'ChangeGameUIState: CSGO_GAME_UI_STATE_LOADINGSCREEN -> CSGO_GAME_UI_STATE_INGAME',
      '[Client] CL:  1: [ALL] x',
      '[ALL]',
      `[ALL] Kenny${LRM}: `,
      '',
      'Host_Error : Disconnect',
    ]) {
      expect(parseChatLine(line)).toBeNull();
    }
  });

  it('parses the chat lines in a real-looking log', () => {
    const log = readFileSync(path.join(__dirname, 'fixtures', 'console.log'), 'utf8');
    const chat = log.split(/\r?\n/).map(parseChatLine).filter(Boolean);
    expect(chat.map((c) => c?.player)).toEqual(['Kenny', 'Marta', 'ropz', 'Kenny']);
  });
});

describe('isOwnMessage', () => {
  const line = { channel: 'all' as const, player: 'Enrico', text: 'hi', dead: false };

  it('matches case-insensitively', () => {
    expect(isOwnMessage(line, ' enrico ')).toBe(true);
  });

  it('never matches an empty name', () => {
    expect(isOwnMessage(line, '')).toBe(false);
  });
});
