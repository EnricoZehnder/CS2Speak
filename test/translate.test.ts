import { describe, expect, it, vi } from 'vitest';
import { DeepLProvider, deeplTarget } from '../src/main/translate/deepl';
import { GoogleProvider, parseGoogle } from '../src/main/translate/google';
import { LibreProvider, libreTarget } from '../src/main/translate/libre';
import type { FetchLike, Provider } from '../src/main/translate/provider';
import { shouldSkip, Translator } from '../src/main/translate/translator';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function fakeProvider(detected = 'es'): Provider & { calls: number } {
  return {
    id: 'fake',
    calls: 0,
    async translate(text) {
      this.calls++;
      return { text: `[${text}]`, detected };
    },
  };
}

describe('shouldSkip', () => {
  it('skips common gaming slang and non-words', () => {
    for (const t of ['gg', 'GG WP', ' ez ', '???', '1v3', ':)', '1:30', '']) {
      expect(shouldSkip(t)).toBe(true);
    }
  });

  it('keeps real sentences', () => {
    for (const t of ['hola amigos', 'два на б', 'gg ich geh jetzt', 'こんにちは']) {
      expect(shouldSkip(t)).toBe(false);
    }
  });
});

describe('Translator', () => {
  it('caches translations', async () => {
    const p = fakeProvider();
    const t = new Translator(p);
    await t.translate('hola amigos', 'en');
    await t.translate('hola amigos', 'en');
    expect(p.calls).toBe(1);
    await t.translate('hola amigos', 'de');
    expect(p.calls).toBe(2);
  });

  it('evicts the oldest entry when full', async () => {
    const p = fakeProvider();
    const t = new Translator(p, { cacheSize: 2 });
    await t.translate('uno dos', 'en');
    await t.translate('tres cuatro', 'en');
    await t.translate('cinco seis', 'en');
    await t.translate('uno dos', 'en');
    expect(p.calls).toBe(4);
  });

  it('flags text that is already in the target language', async () => {
    const t = new Translator(fakeProvider('en-US'));
    const r = await t.translate('hello there', 'en');
    expect(r.same).toBe(true);
  });

  it('does not call the provider for slang', async () => {
    const p = fakeProvider();
    const r = await new Translator(p).translate('gg', 'en');
    expect(r).toMatchObject({ skipped: true, text: 'gg' });
    expect(p.calls).toBe(0);
  });

  it('clears the cache when the provider changes', async () => {
    const a = fakeProvider();
    const t = new Translator(a);
    await t.translate('hola amigos', 'en');
    const b = { ...fakeProvider(), id: 'other' };
    t.setProvider(b);
    await t.translate('hola amigos', 'en');
    expect(b.calls).toBe(1);
  });
});

describe('GoogleProvider', () => {
  it('joins segments and reads the detected language', async () => {
    const fetch = vi.fn<FetchLike>(async () =>
      jsonResponse([
        [
          ['Hello ', 'Hola ', null],
          ['friends', 'amigos', null],
        ],
        null,
        'es',
      ]),
    );
    const r = await new GoogleProvider(fetch).translate('Hola amigos', 'en');
    expect(r).toEqual({ text: 'Hello friends', detected: 'es' });
    const url = new URL(fetch.mock.calls[0]![0]);
    expect(url.searchParams.get('tl')).toBe('en');
    expect(url.searchParams.get('q')).toBe('Hola amigos');
  });

  it('reports rate limits', async () => {
    const fetch: FetchLike = async () => new Response('', { status: 429 });
    await expect(new GoogleProvider(fetch).translate('hola', 'en')).rejects.toThrow(/rate limited/);
  });

  it('rejects garbage', () => {
    expect(() => parseGoogle({})).toThrow();
  });
});

describe('DeepLProvider', () => {
  it('uses the free host for :fx keys and maps languages', async () => {
    const fetch = vi.fn<FetchLike>(async () =>
      jsonResponse({ translations: [{ text: 'Hello', detected_source_language: 'ES' }] }),
    );
    const r = await new DeepLProvider(fetch, 'abc:fx').translate('Hola', 'en');
    expect(r).toEqual({ text: 'Hello', detected: 'es' });
    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api-free.deepl.com/v2/translate');
    expect(JSON.parse(String(init?.body))).toEqual({ text: ['Hola'], target_lang: 'EN-US' });
  });

  it('needs a key', async () => {
    await expect(new DeepLProvider(vi.fn(), '').translate('x', 'en')).rejects.toThrow(/API key/);
  });

  it('maps target codes', () => {
    expect(deeplTarget('pt')).toBe('PT-BR');
    expect(deeplTarget('zh-TW')).toBe('ZH-HANT');
    expect(deeplTarget('de')).toBe('DE');
  });
});

describe('LibreProvider', () => {
  it('posts to /translate', async () => {
    const fetch = vi.fn<FetchLike>(async () =>
      jsonResponse({ translatedText: 'Hello', detectedLanguage: { language: 'fr' } }),
    );
    const r = await new LibreProvider(fetch, 'https://lt.example.com/', 'k').translate(
      'Salut',
      'en',
    );
    expect(r).toEqual({ text: 'Hello', detected: 'fr' });
    expect(fetch.mock.calls[0]![0]).toBe('https://lt.example.com/translate');
    expect(JSON.parse(String(fetch.mock.calls[0]![1]?.body))).toMatchObject({ api_key: 'k' });
  });

  it('maps target codes', () => {
    expect(libreTarget('zh-CN')).toBe('zh-Hans');
    expect(libreTarget('en')).toBe('en');
  });
});
