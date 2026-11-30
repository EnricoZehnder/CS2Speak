import {
  expectOk,
  ProviderError,
  type FetchLike,
  type Provider,
  type Translation,
} from './provider';

export function libreTarget(code: string): string {
  const c = code.toLowerCase();
  if (c === 'zh-cn') return 'zh-Hans';
  if (c === 'zh-tw') return 'zh-Hant';
  if (c === 'no') return 'nb';
  return c.split('-')[0]!;
}

export class LibreProvider implements Provider {
  readonly id = 'libre';

  constructor(
    private readonly fetch: FetchLike,
    private readonly url: string,
    private readonly key: string,
  ) {}

  async translate(text: string, target: string, signal?: AbortSignal): Promise<Translation> {
    if (!this.url) throw new ProviderError('LibreTranslate: no server URL set');
    const body: Record<string, string> = {
      q: text,
      source: 'auto',
      target: libreTarget(target),
      format: 'text',
    };
    if (this.key) body.api_key = this.key;
    const res = await this.fetch(`${this.url.replace(/\/+$/, '')}/translate`, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    await expectOk(res, 'LibreTranslate');
    const data = (await res.json()) as {
      translatedText?: string;
      detectedLanguage?: { language?: string };
    };
    if (typeof data.translatedText !== 'string') {
      throw new ProviderError('LibreTranslate: unexpected response');
    }
    return { text: data.translatedText, detected: data.detectedLanguage?.language };
  }
}
