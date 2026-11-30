export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface Translation {
  text: string;
  detected?: string;
}

export interface Provider {
  readonly id: string;
  translate(text: string, target: string, signal?: AbortSignal): Promise<Translation>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export async function expectOk(res: Response, name: string): Promise<void> {
  if (res.ok) return;
  let detail = '';
  try {
    detail = (await res.text()).slice(0, 200);
  } catch {
    // ignore
  }
  if (res.status === 429) throw new ProviderError(`${name}: rate limited, slow down`, 429);
  if (res.status === 401 || res.status === 403) {
    throw new ProviderError(`${name}: API key rejected`, res.status);
  }
  throw new ProviderError(`${name}: HTTP ${res.status}${detail ? ` ${detail}` : ''}`, res.status);
}
