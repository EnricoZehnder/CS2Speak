import type { Settings } from '../../shared/types';
import { DeepLProvider } from './deepl';
import { GoogleProvider } from './google';
import { LibreProvider } from './libre';
import type { FetchLike, Provider } from './provider';

export { Translator, shouldSkip } from './translator';
export type { FetchLike, Provider } from './provider';

export function createProvider(settings: Settings, fetch: FetchLike): Provider {
  switch (settings.provider) {
    case 'deepl':
      return new DeepLProvider(fetch, settings.deeplKey.trim());
    case 'libre':
      return new LibreProvider(fetch, settings.libreUrl.trim(), settings.libreKey.trim());
    default:
      return new GoogleProvider(fetch);
  }
}
