export function byId<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`В popup.html нет элемента #${id}`);
  return element;
}

export function within(root: ParentNode, selector: string): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`В шаблоне нет элемента ${selector}`);
  return element;
}
