import type { PageMessage, VisitReply } from '../shared/messages';

const BADGE_COLOR = '#ffd84d';

/** Для вкладки помним сайт, на котором скрыли карточку. Память живёт до закрытия браузера. */
function dismissedKey(tabId: number): string {
  return `dismissed:${String(tabId)}`;
}

async function setBadge(tabId: number, hasNote: boolean): Promise<void> {
  await chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR });
  await chrome.action.setBadgeText({ tabId, text: hasNote ? '1' : '' });
}

async function isDismissed(tabId: number, siteKey: string): Promise<boolean> {
  const key = dismissedKey(tabId);
  const items = await chrome.storage.session.get<Record<string, string>>(key);
  if (items[key] === siteKey) return true;
  // Во вкладке открыли другой сайт: визит закончился, в следующий раз карточка появится снова.
  await chrome.storage.session.remove(key);
  return false;
}

async function setDismissed(tabId: number, siteKey: string, dismissed: boolean): Promise<void> {
  const key = dismissedKey(tabId);
  if (dismissed) await chrome.storage.session.set({ [key]: siteKey });
  else await chrome.storage.session.remove(key);
}

async function handle(message: PageMessage, tabId: number): Promise<VisitReply> {
  // Вкладку могли закрыть раньше, чем дошло сообщение, тогда метку ставить некуда.
  await setBadge(tabId, message.hasNote).catch(() => undefined);
  if (message.type === 'visit') return { dismissed: await isDismissed(tabId, message.key) };
  await setDismissed(tabId, message.key, message.dismissed);
  return { dismissed: message.dismissed };
}

chrome.runtime.onMessage.addListener((message: PageMessage, sender, sendResponse) => {
  const tabId = sender.tab?.id;
  if (tabId === undefined) return false;
  handle(message, tabId).then(sendResponse, (error: unknown) => {
    console.error(error);
    sendResponse({ dismissed: false } satisfies VisitReply);
  });
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void chrome.storage.session.remove(dismissedKey(tabId));
});
