import type { Note, NoteStore } from './notes';

const PREFIX = 'note:';

export function storageKey(siteKey: string): string {
  return PREFIX + siteKey;
}

/** Каждая заметка лежит под своим ключом: странице не нужно читать заметки других сайтов. */
export const chromeStore: NoteStore = {
  async list() {
    const items = await chrome.storage.local.get<Record<string, Note>>(null);
    return Object.entries(items)
      .filter(([key]) => key.startsWith(PREFIX))
      .map(([, note]) => note);
  },
  async get(siteKey) {
    const key = storageKey(siteKey);
    const items = await chrome.storage.local.get<Record<string, Note>>(key);
    return items[key];
  },
  async put(note) {
    await chrome.storage.local.set({ [storageKey(note.key)]: note });
  },
  async remove(siteKey) {
    await chrome.storage.local.remove(storageKey(siteKey));
  },
};
