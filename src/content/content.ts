import type { PageMessage, VisitReply } from '../shared/messages';
import { siteFromUrl, type Note } from '../shared/notes';
import { chromeStore, storageKey } from '../shared/store';
import { createCard } from './card';

declare global {
  interface Document {
    readonly prerendering?: boolean;
  }
}

function start(siteKey: string): void {
  let note: Note | undefined;
  let dismissed = false;

  const card = createCard(() => {
    dismissed = true;
    render();
    reportChange();
  });

  function render(): void {
    if (note?.showOnPage && !dismissed) card.show(note.text);
    else card.hide();
  }

  function reportChange(): void {
    const message: PageMessage = {
      type: 'change',
      key: siteKey,
      hasNote: note !== undefined,
      dismissed,
    };
    // После обновления расширения старая страница теряет с ним связь, пока её не перезагрузят.
    chrome.runtime.sendMessage(message).catch(() => undefined);
  }

  async function visit(): Promise<void> {
    note = await chromeStore.get(siteKey);
    const message: PageMessage = { type: 'visit', key: siteKey, hasNote: note !== undefined };
    const reply = await chrome.runtime.sendMessage<PageMessage, VisitReply>(message);
    dismissed = reply.dismissed;
    render();
  }

  chrome.storage.local.onChanged.addListener((changes) => {
    const change = changes[storageKey(siteKey)];
    if (!change) return;
    const wasShown = note?.showOnPage ?? false;
    note = change.newValue as Note | undefined;
    // Новая заметка или включённый показ важнее того, что карточку раньше скрыли.
    if (note?.showOnPage && !wasShown) dismissed = false;
    render();
    reportChange();
  });

  // Возврат кнопкой «Назад» восстанавливает страницу из памяти, не запуская скрипт заново.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) visit().catch(console.error);
  });

  visit().catch(console.error);
}

const site = siteFromUrl(location.href);
if (site) {
  const { key } = site;
  // Chrome умеет загружать страницу заранее. Пока её не открыли, это ещё не визит.
  if (document.prerendering) {
    document.addEventListener(
      'prerenderingchange',
      () => {
        start(key);
      },
      { once: true },
    );
  } else {
    start(key);
  }
}
