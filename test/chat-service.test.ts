import { describe, expect, it } from 'vitest';
import { ChatService } from '../src/main/chat-service';
import { applyPatch, DEFAULT_SETTINGS } from '../src/main/settings';
import type { ChatMessage, Settings } from '../src/shared/types';
import { showInOverlay } from '../src/shared/visibility';

const LRM = String.fromCharCode(0x200e);

function googleFetch(detected: string, fail = false) {
  return async (url: string) => {
    if (fail) throw new TypeError('fetch failed');
    const q = new URL(url).searchParams.get('q') ?? '';
    return new Response(JSON.stringify([[[`EN(${q})`, q]], null, detected]));
  };
}

function setup(patch: Parameters<typeof applyPatch>[1] = {}, detected = 'es', fail = false) {
  const settings: Settings = applyPatch(DEFAULT_SETTINGS, patch);
  const service = new ChatService(settings, {
    fetch: googleFetch(detected, fail),
    findLog: async () => null,
  });
  const events: ChatMessage[] = [];
  service.on('message', (m: ChatMessage) => events.push(m));
  return { service, events };
}

async function settle(events: ChatMessage[], id: number): Promise<ChatMessage> {
  await expect.poll(() => events.find((e) => e.id === id && e.state !== 'pending')).toBeTruthy();
  return events.filter((e) => e.id === id).at(-1)!;
}

describe('ChatService', () => {
  it('translates chat lines', async () => {
    const { service, events } = setup();
    const msg = service.handleLine(`[ALL] Kenny${LRM}: hola amigos`);
    expect(msg?.state).toBe('pending');
    const done = await settle(events, msg!.id);
    expect(done).toMatchObject({ state: 'done', translated: 'EN(hola amigos)', sourceLang: 'es' });
    expect(service.lastLanguage()).toBe('es');
  });

  it('ignores non-chat lines and own messages', () => {
    const { service } = setup({ ownName: 'Kenny' });
    expect(service.handleLine('Loading map "de_dust2"')).toBeNull();
    expect(service.handleLine(`[ALL] Kenny${LRM}: hola`)).toBeNull();
  });

  it('respects the channel filters', () => {
    const { service } = setup({ translateTeam: false });
    expect(service.handleLine(`[CT] Bob${LRM}: hola amigos`)).toBeNull();
    expect(service.handleLine(`[ALL] Bob${LRM}: hola amigos`)).not.toBeNull();
  });

  it('marks messages in the target language as same', async () => {
    const { service, events } = setup({}, 'en');
    const msg = service.handleLine(`[ALL] Bob${LRM}: hello everyone`);
    expect((await settle(events, msg!.id)).state).toBe('same');
  });

  it('reports translation errors in the status', async () => {
    const { service, events } = setup({}, 'es', true);
    const msg = service.handleLine(`[ALL] Bob${LRM}: hola amigos`);
    const done = await settle(events, msg!.id);
    expect(done.state).toBe('error');
    expect(service.getStatus().translateError).toMatch(/could not reach/i);
  });

  it('reports a missing console.log', async () => {
    const { service } = setup();
    await service.start();
    expect(service.getStatus().log).toBe('no-path');
    service.stop();
  });
});

describe('showInOverlay', () => {
  const base = { id: 1, time: 0, channel: 'all', player: 'a', text: 'b', dead: false } as const;

  it('hides pending and same-language messages by default', () => {
    expect(showInOverlay({ ...base, state: 'pending' }, true)).toBe(false);
    expect(showInOverlay({ ...base, state: 'same' }, false)).toBe(false);
    expect(showInOverlay({ ...base, state: 'same' }, true)).toBe(true);
    expect(showInOverlay({ ...base, state: 'done' }, false)).toBe(true);
    expect(showInOverlay({ ...base, state: 'error' }, false)).toBe(true);
  });
});
