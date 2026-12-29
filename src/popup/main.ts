import { siteFromUrl, type Note, type Site } from '../shared/notes';
import { readableHost } from '../shared/punycode';
import { chromeStore } from '../shared/store';
import { byId, within } from './dom';

const tabSite = byId('tab-site', HTMLButtonElement);
const tabAll = byId('tab-all', HTMLButtonElement);
const count = byId('count', HTMLElement);
const editor = byId('editor', HTMLElement);
const unsupported = byId('unsupported', HTMLElement);
const all = byId('all', HTMLElement);
const siteName = byId('site-name', HTMLElement);
const status = byId('status', HTMLElement);
const text = byId('text', HTMLTextAreaElement);
const showOnPage = byId('show-on-page', HTMLInputElement);
const deleteButton = byId('delete', HTMLButtonElement);
const list = byId('list', HTMLElement);
const listEmpty = byId('list-empty', HTMLElement);
const rowTemplate = byId('row', HTMLTemplateElement);

// Демо-данные нужны только для `npm run dev`, в сборку расширения они не попадают.
const demo = import.meta.env.DEV ? await import('./demo') : null;
const store = demo?.demoStore ?? chromeStore;

async function currentUrl(): Promise<string | undefined> {
  if (demo) return demo.demoUrl();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.url;
}

const currentSite = siteFromUrl(await currentUrl());
let editedSite: Site | null = null;

const time = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric' });

function describeDate(timestamp: number): string {
  const date = new Date(timestamp);
  const isToday = date.toDateString() === new Date().toDateString();
  return isToday ? `Изменено сегодня в ${time.format(date)}` : `Изменено ${day.format(date)}`;
}

function setStatus(message: string, isError = false): void {
  status.textContent = message;
  status.dataset.error = String(isError);
}

/** Запускает действие и показывает ошибку в окне, а не только в консоли. */
function run(action: () => Promise<void>): void {
  action().catch((error: unknown) => {
    console.error(error);
    setStatus('Не удалось сохранить. Закройте окно и попробуйте ещё раз.', true);
  });
}

function showSection(section: HTMLElement, tab: HTMLButtonElement): void {
  for (const element of [editor, unsupported, all]) element.hidden = element !== section;
  for (const button of [tabSite, tabAll]) {
    button.setAttribute('aria-current', String(button === tab));
  }
}

async function updateCount(): Promise<void> {
  const { length } = await store.list();
  count.textContent = length > 0 ? String(length) : '';
}

async function openEditor(site: Site): Promise<void> {
  const note = await store.get(site.key);
  editedSite = site;
  siteName.textContent = readableHost(site.key);
  text.value = note?.text ?? '';
  showOnPage.checked = note?.showOnPage ?? true;
  deleteButton.hidden = !note;
  setStatus(note ? describeDate(note.updatedAt) : 'Сохраняется сразу, пока вы пишете');
  showSection(editor, site.key === currentSite?.key ? tabSite : tabAll);
  text.focus();
}

async function openCurrentSite(): Promise<void> {
  if (currentSite) await openEditor(currentSite);
  else showSection(unsupported, tabSite);
}

function createRow(note: Note): Node {
  const row = rowTemplate.content.cloneNode(true) as DocumentFragment;
  const host = readableHost(note.key);
  within(row, '.row-site').textContent = host;
  within(row, '.row-text').textContent = note.text;
  within(row, '.row-main').addEventListener('click', () => {
    run(() => openEditor(note));
  });
  const open = within(row, '.row-open');
  open.setAttribute('aria-label', `Открыть ${host}`);
  open.addEventListener('click', () => {
    window.open(note.origin, '_blank', 'noopener');
  });
  return row;
}

async function openList(): Promise<void> {
  const notes = await store.list();
  notes.sort((a, b) => b.updatedAt - a.updatedAt);
  list.replaceChildren(...notes.map(createRow));
  listEmpty.hidden = notes.length > 0;
  showSection(all, tabAll);
}

async function save(): Promise<void> {
  if (!editedSite) return;
  const { key, origin } = editedSite;
  const isBlank = text.value.trim() === '';
  if (isBlank) {
    await store.remove(key);
  } else {
    await store.put({
      key,
      origin,
      text: text.value,
      showOnPage: showOnPage.checked,
      updatedAt: Date.now(),
    });
  }
  deleteButton.hidden = isBlank;
  setStatus(isBlank ? 'Пустая заметка не сохраняется' : 'Сохранено');
  await updateCount();
}

async function deleteEdited(): Promise<void> {
  if (!editedSite) return;
  await store.remove(editedSite.key);
  await updateCount();
  await openEditor(editedSite);
}

tabSite.addEventListener('click', () => {
  run(openCurrentSite);
});
tabAll.addEventListener('click', () => {
  run(openList);
});
text.addEventListener('input', () => {
  run(save);
});
showOnPage.addEventListener('change', () => {
  if (text.value.trim() !== '') run(save);
});
deleteButton.addEventListener('click', () => {
  run(deleteEdited);
});

run(async () => {
  await updateCount();
  await openCurrentSite();
});
