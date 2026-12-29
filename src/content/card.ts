import css from './card.css?inline';

const SVG = 'http://www.w3.org/2000/svg';

export interface NoteCard {
  show(text: string): void;
  hide(): void;
}

function createCross(): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 12 12');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', 'M2 2l8 8M10 2l-8 8');
  svg.append(path);
  return svg;
}

/**
 * Карточка живёт в закрытом Shadow DOM, поэтому стили сайта и карточки не влияют друг на друга.
 * Текст вставляется только через textContent: разметка из заметки на странице не выполнится.
 */
export function createCard(onClose: () => void): NoteCard {
  const host = document.createElement('site-note-card');
  const shadow = host.attachShadow({ mode: 'closed' });
  const styles = new CSSStyleSheet();
  styles.replaceSync(css);
  shadow.adoptedStyleSheets = [styles];

  const card = document.createElement('aside');
  card.className = 'card';
  card.setAttribute('aria-label', 'Ваша заметка к этому сайту');
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  const header = document.createElement('header');
  const close = document.createElement('button');
  close.type = 'button';
  close.title = 'Скрыть до следующего визита';
  close.setAttribute('aria-label', close.title);
  close.append(createCross());
  close.addEventListener('click', onClose);
  header.append('Ваша заметка', close);
  const body = document.createElement('p');
  sheet.append(header, body);
  card.append(sheet);
  shadow.append(card);

  return {
    show(text) {
      body.textContent = text;
      if (!host.isConnected) document.documentElement.append(host);
    },
    hide() {
      host.remove();
    },
  };
}
