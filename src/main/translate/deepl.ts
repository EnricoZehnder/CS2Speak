import {
  expectOk,
  ProviderError,
  type FetchLike,
  type Provider,
  type Translation,
} from './provider';

export function deeplTarget(code: string): string {
  const c = code.toLowerCase();
  if (c === 'en') return 'EN-US';
  if (c === 'pt') return 'PT-BR';
  if (c === 'zh-cn' || c === 'zh') return 'ZH-HANS';
  if (c === 'zh-tw') return 'ZH-HANT';
  if (c === 'no') return 'NB';
  return c.split('-')[0]!.toUpperCase();
}

export class DeepLProvider implements Provider {
  readonly id = 'deepl';

  constructor(
    private readonly fetch: FetchLike,
    private readonly key: string,
  ) {}

  async translate(text: string, target: string, signal?: AbortSignal): Promise<Translation> {
    if (!this.key) throw new ProviderError('DeepL: no API key set');
    // free plan keys end in ":fx" and use a different host
    const host = this.key.endsWith(':fx') ? 'api-free.deepl.com' : 'api.deepl.com';
    const res = await this.fetch(`https://${host}/v2/translate`, {
      method: 'POST',
      signal,
      headers: {
        Authorization: `DeepL-Auth-Key ${this.key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: [text], target_lang: deeplTarget(target) }),
    });
    await expectOk(res, 'DeepL');
    const data = (await res.json()) as {
      translations?: { text: string; detected_source_language?: string }[];
    };
    const t = data.translations?.[0];
    if (!t) throw new ProviderError('DeepL: unexpected response');
    return { text: t.text, detected: t.detected_source_language?.toLowerCase() };
  }
}
