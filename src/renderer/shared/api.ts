import type { Api } from '../../shared/types';

declare global {
  interface Window {
    cs2speak: Api;
  }
}

export const api = window.cs2speak;
