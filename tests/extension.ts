import { fileURLToPath } from 'node:url';
import {
  test as base,
  chromium,
  type BrowserContext,
  type CDPSession,
  type Page,
  type Worker,
} from '@playwright/test';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));

interface DomNode {
  nodeId: number;
  nodeName: string;
  nodeValue: string;
  children?: DomNode[];
  shadowRoots?: DomNode[];
}

function findNode(node: DomNode, name: string): DomNode | undefined {
  if (node.nodeName === name) return node;
  for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) {
    const found = findNode(child, name);
    if (found) return found;
  }
  return undefined;
}

export class Extension {
  constructor(
    readonly context: BrowserContext,
    private readonly browserCdp: CDPSession,
    private readonly worker: Worker,
    readonly id: string,
  ) {}

  async visit(url: string): Promise<Page> {
    const page = await this.context.newPage();
    await page.goto(url);
    return page;
  }

  /** Окно расширения во вкладке: так им удобно управлять. Адрес текущей вкладки подставляется. */
  async openPopup(currentUrl: string): Promise<Page> {
    const popup = await this.context.newPage();
    await popup.addInitScript((url) => {
      Object.assign(chrome.tabs, { query: () => Promise.resolve([{ url }]) });
    }, currentUrl);
    await popup.goto(`chrome-extension://${this.id}/popup.html`);
    await popup.locator('[aria-current="true"]').waitFor();
    return popup;
  }

  /** Нажимает на значок расширения и возвращает функцию для запуска кода в открывшемся окне. */
  async clickIcon(tabUrl: string): Promise<(expression: string) => Promise<unknown>> {
    const cdp = this.browserCdp;
    const tabs = await cdp.send('Target.getTargets', { filter: [{ type: 'tab' }] });
    const tab = tabs.targetInfos.find(({ url }) => url === tabUrl);
    if (!tab) throw new Error(`Нет вкладки ${tabUrl}`);
    await cdp.send('Extensions.triggerAction', { id: this.id, targetId: tab.targetId });

    const popupUrl = `chrome-extension://${this.id}/popup.html`;
    let targetId: string | undefined;
    while (!targetId) {
      const { targetInfos } = await cdp.send('Target.getTargets');
      targetId = targetInfos.find(({ url }) => url === popupUrl)?.targetId;
    }
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: false });

    let lastId = 0;
    return (expression) =>
      new Promise((resolve) => {
        const id = ++lastId;
        cdp.on('Target.receivedMessageFromTarget', (event) => {
          const reply = JSON.parse(event.message) as {
            id?: number;
            result?: { result?: { value?: unknown } };
          };
          if (event.sessionId === sessionId && reply.id === id)
            resolve(reply.result?.result?.value);
        });
        const params = { expression, awaitPromise: true, returnByValue: true };
        const message = JSON.stringify({ id, method: 'Runtime.evaluate', params });
        void cdp.send('Target.sendMessageToTarget', { sessionId, message });
      });
  }

  /** Метки на значке по всем вкладкам. */
  async badges(): Promise<string[]> {
    return this.worker.evaluate(async () => {
      const tabs = await chrome.tabs.query({});
      const texts = await Promise.all(
        tabs.map(({ id }) => chrome.action.getBadgeText(id === undefined ? {} : { tabId: id })),
      );
      return texts.filter((text) => text !== '');
    });
  }

  private async cardNode(page: Page, name: string) {
    const cdp = await this.context.newCDPSession(page);
    const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
    const host = findNode(root, 'SITE-NOTE-CARD');
    return { cdp, node: host && findNode(host, name) };
  }

  /** Текст карточки или null, если её нет. Карточка в закрытом Shadow DOM, обычный поиск её не видит. */
  async cardText(page: Page): Promise<string | null> {
    const { cdp, node } = await this.cardNode(page, 'P');
    await cdp.detach();
    return node ? (node.children ?? []).map((child) => child.nodeValue).join('') : null;
  }

  async closeCard(page: Page): Promise<void> {
    const { cdp, node } = await this.cardNode(page, 'BUTTON');
    if (!node) throw new Error('Карточки на странице нет');
    const { model } = await cdp.send('DOM.getBoxModel', { nodeId: node.nodeId });
    const [left = 0, top = 0] = model.content;
    await page.mouse.click(left + model.width / 2, top + model.height / 2);
    await cdp.detach();
  }
}

export const test = base.extend<{ extension: Extension }>({
  extension: async ({ headless }, use) => {
    // Обычный Chrome не принимает --load-extension, поэтому расширение загружается через CDP.
    const context = await chromium.launchPersistentContext('', {
      channel: 'chrome',
      headless,
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--enable-unsafe-extension-debugging'],
    });
    await context.route(/^http:\/\/[^/]+\.test\//, (route) =>
      route.fulfill({
        contentType: 'text/html; charset=utf-8',
        headers: route.request().url().includes('strict')
          ? { 'content-security-policy': "default-src 'none'" }
          : {},
        body: '<!doctype html><title>Сайт</title><h1>Сайт</h1>',
      }),
    );
    const browserCdp = await context.browser()?.newBrowserCDPSession();
    if (!browserCdp) throw new Error('Нет доступа к браузеру по CDP');
    const workerStarted = context.waitForEvent('serviceworker');
    const { id } = await browserCdp.send('Extensions.loadUnpacked', { path: DIST });
    await use(new Extension(context, browserCdp, await workerStarted, id));
    await context.close();
  },
});

export { expect } from '@playwright/test';
