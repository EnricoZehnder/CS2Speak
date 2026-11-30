import { contextBridge, ipcRenderer } from 'electron';
import type { Api } from '../shared/types';

function listen<T>(channel: string, cb: (value: T) => void): void {
  ipcRenderer.on(channel, (_e, value: T) => cb(value));
}

const api: Api = {
  getVersion: () => ipcRenderer.invoke('app:version'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  onSettings: (cb) => listen('settings', cb),
  getStatus: () => ipcRenderer.invoke('status:get'),
  onStatus: (cb) => listen('status', cb),
  getHistory: () => ipcRenderer.invoke('chat:history'),
  onMessage: (cb) => listen('chat:message', cb),
  detectLogPath: () => ipcRenderer.invoke('log:detect'),
  browseLogPath: () => ipcRenderer.invoke('log:browse'),
  previewReply: (text, lang) => ipcRenderer.invoke('reply:preview', text, lang),
  writeReply: (text, lang, team) => ipcRenderer.invoke('reply:write', text, lang, team),
  setEditMode: (on) => ipcRenderer.send('overlay:edit', on),
  onEditMode: (cb) => listen('overlay:edit', cb),
  testOverlay: () => ipcRenderer.send('overlay:test'),
  bubbleDrag: (dx, dy) => ipcRenderer.send('bubble:drag', dx, dy),
  bubbleDragEnd: () => ipcRenderer.send('bubble:drag-end'),
  bubbleClick: () => ipcRenderer.send('bubble:click'),
  closePanel: () => ipcRenderer.send('panel:close'),
  quit: () => ipcRenderer.send('app:quit'),
  openRepo: () => ipcRenderer.send('app:repo'),
};

contextBridge.exposeInMainWorld('cs2speak', api);
