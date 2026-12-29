export interface Site {
  /** Адрес сайта без www, по нему заметка находится при следующем заходе. */
  key: string;
  /** Полный адрес, чтобы открыть сайт из списка заметок. */
  origin: string;
}

export interface Note extends Site {
  text: string;
  showOnPage: boolean;
  updatedAt: number;
}

export interface NoteStore {
  list(): Promise<Note[]>;
  get(key: string): Promise<Note | undefined>;
  put(note: Note): Promise<void>;
  remove(key: string): Promise<void>;
}

/** Возвращает null для служебных страниц браузера, файлов и пустых вкладок. */
export function siteFromUrl(url: string | undefined): Site | null {
  if (!url || !URL.canParse(url)) return null;
  const { protocol, host, origin } = new URL(url);
  if (protocol !== 'http:' && protocol !== 'https:') return null;
  return { key: host.replace(/^www\./, ''), origin };
}
