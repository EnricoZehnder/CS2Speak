import {
  expectOk,
  ProviderError,
  type FetchLike,
  type Provider,
  type Translation,
} from './provider';

// Public web endpoint used by the Google Translate widget. No key, but rate limited.
const ENDPOINT = 'https://translate.googleapis.com/translate_a/single';

export class GoogleProvider implements Provider {
  readonly id = 'google';

  constructor(private readonly fetch: FetchLike) {}

  async translate(text: string, target: string, signal?: AbortSignal): Promise<Translation> {
    const params = new URLSearchParams({ client: 'gtx', sl: 'auto', tl: target, dt: 't', q: text });
    const res = await this.fetch(`${ENDPOINT}?${params}`, { signal });
    await expectOk(res, 'Google');
    return parseGoogle(await res.json());
  }
}

export function parseGoogle(data: unknown): Translation {
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new ProviderError('Google: unexpected response');
  }
  const text = (data[0] as unknown[])
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('');
  const detected = typeof data[2] === 'string' ? data[2] : undefined;
  return { text, detected };
}
