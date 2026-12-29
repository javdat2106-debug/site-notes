import { siteFromUrl, type Note, type NoteStore } from '../shared/notes';

const HOUR = 3_600_000;

function demoNote(url: string, text: string, hoursAgo: number): Note {
  const site = siteFromUrl(url) ?? { key: url, origin: url };
  return { ...site, text, showOnPage: true, updatedAt: Date.now() - hoursAgo * HOUR };
}

const notes = new Map(
  [
    demoNote('https://www.ozon.ru', 'Промокод до пятницы. Размер кроссовок 42, не 43!', 2),
    demoNote('https://github.com', 'Обновить README и ответить в issue про тёмную тему', 26),
    demoNote('https://xn--e1afmkfd.xn--p1ai', 'Кабинет открывается только с VPN офиса', 90),
    demoNote('https://docs.google.com', 'Отчёт за декабрь в папке «Финансы»', 400),
  ].map((note) => [note.key, note]),
);

/** Хранилище для просмотра интерфейса через `npm run dev`, где нет API расширений. */
export const demoStore: NoteStore = {
  list: () => Promise.resolve([...notes.values()]),
  get: (key) => Promise.resolve(notes.get(key)),
  put: (note) => {
    notes.set(note.key, note);
    return Promise.resolve();
  },
  remove: (key) => {
    notes.delete(key);
    return Promise.resolve();
  },
};

/** Адрес «текущей вкладки» задаётся параметром: popup.html?url=https://example.com */
export function demoUrl(): string {
  return new URLSearchParams(location.search).get('url') ?? 'https://www.ozon.ru/cart';
}
