import { sameLanguage } from '../../shared/languages';
import type { Provider, Translation } from './provider';

export interface TranslateOutcome extends Translation {
  // source was already in the target language
  same: boolean;
  // not sent to the provider at all (slang, numbers, ...)
  skipped: boolean;
}

// Short gaming chat that machine translation usually mangles.
// prettier-ignore
const PASSTHROUGH = new Set([
  'gg', 'ggs', 'ggwp', 'gg wp', 'wp', 'gl', 'hf', 'glhf', 'gl hf', 'nt', 'ns', 'nc', 'ez',
  'ezz', 'lol', 'lmao', 'xd', 'xdd', 'ty', 'thx', 'np', 'rip', 'wtf', 'omg', 'ok', 'kk', 'k',
  'afk', 'brb', 'eco', 'ff', 'mb', 'gj', 'pls', 'plz', 'rush b', 'awp', 'ak', 'm4', '?', '??',
]);

export function shouldSkip(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!t) return true;
  if (PASSTHROUGH.has(t)) return true;
  // nothing that looks like a word, e.g. "1v3" "???" ":)" "100hp"
  return !/\p{L}{2,}/u.test(t);
}

export class Translator {
  private cache = new Map<string, Translation>();

  constructor(
    private provider: Provider,
    private readonly opts: { cacheSize?: number; timeoutMs?: number } = {},
  ) {}

  setProvider(provider: Provider): void {
    if (provider.id !== this.provider.id) this.cache.clear();
    this.provider = provider;
  }

  async translate(text: string, target: string): Promise<TranslateOutcome> {
    if (shouldSkip(text)) return { text, same: false, skipped: true };

    const key = `${this.provider.id}|${target}|${text}`;
    let result = this.cache.get(key);
    if (result) {
      // refresh LRU position
      this.cache.delete(key);
      this.cache.set(key, result);
    } else {
      const signal = AbortSignal.timeout(this.opts.timeoutMs ?? 8000);
      result = await this.provider.translate(text, target, signal);
      this.remember(key, result);
    }

    const same =
      sameLanguage(result.detected, target) ||
      result.text.trim().toLowerCase() === text.trim().toLowerCase();
    return { ...result, same, skipped: false };
  }

  private remember(key: string, value: Translation): void {
    this.cache.set(key, value);
    const max = this.opts.cacheSize ?? 500;
    while (this.cache.size > max) {
      const oldest = this.cache.keys().next().value;
      if (oldest === undefined) break;
      this.cache.delete(oldest);
    }
  }
}
