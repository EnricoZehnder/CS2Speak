import type { ChatMessage } from './types';

export function showInOverlay(m: ChatMessage, showSameLanguage: boolean): boolean {
  if (m.state === 'pending') return false;
  if (m.state === 'same' || m.state === 'skipped') return showSameLanguage;
  return true;
}
