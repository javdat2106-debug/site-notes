/** Сообщения от страницы фоновому скрипту. */
export type PageMessage =
  /** Страница открылась. В ответ приходит VisitReply. */
  | { type: 'visit'; key: string; hasNote: boolean }
  /** Заметку изменили или карточку скрыли, пока страница открыта. */
  | { type: 'change'; key: string; hasNote: boolean; dismissed: boolean };

export interface VisitReply {
  /** Карточку уже скрыли во время этого визита на сайт. */
  dismissed: boolean;
}
