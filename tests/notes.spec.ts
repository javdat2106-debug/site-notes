import { expect, test } from './extension';

const SHOP = 'http://www.shop.test/';
const OTHER = 'http://other.test/';

test('заметка из окна появляется на сайте и переживает перезагрузку', async ({ extension }) => {
  const page = await extension.visit(SHOP);
  const popup = await extension.openPopup(SHOP);
  await expect(popup.locator('#site-name')).toHaveText('shop.test');

  const text = 'Промокод\n<img src=x onerror="document.title=1">';
  await popup.fill('#text', text);
  await expect(popup.locator('#status')).toHaveText('Сохранено');
  await expect.poll(() => extension.cardText(page)).toBe(text);

  await page.reload();
  await expect.poll(() => extension.cardText(page)).toBe(text);
  await expect(page).toHaveTitle('Сайт');
  await expect.poll(() => extension.badges()).toEqual(['1']);
});

test('адреса с www и без www считаются одним сайтом, поддомены разными', async ({ extension }) => {
  const popup = await extension.openPopup(SHOP);
  await popup.fill('#text', 'Общая');
  await expect(popup.locator('#status')).toHaveText('Сохранено');

  const same = await extension.visit('http://shop.test/cart');
  await expect.poll(() => extension.cardText(same)).toBe('Общая');
  await extension.visit('http://blog.shop.test/');
  await extension.visit(OTHER);
  await expect.poll(() => extension.badges()).toEqual(['1']);
});

test('скрытая карточка возвращается только при новом визите', async ({ extension }) => {
  const popup = await extension.openPopup(SHOP);
  await popup.fill('#text', 'Напоминание');
  await expect(popup.locator('#status')).toHaveText('Сохранено');
  const page = await extension.visit(SHOP);
  await expect.poll(() => extension.cardText(page)).toBe('Напоминание');

  await extension.closeCard(page);
  await expect.poll(() => extension.cardText(page)).toBeNull();
  await page.goto(`${SHOP}cart`);
  await expect.poll(() => extension.badges()).toEqual(['1']);
  await page.waitForTimeout(500);
  expect(await extension.cardText(page)).toBeNull();

  await page.goto(OTHER);
  await expect.poll(() => extension.badges()).toEqual([]);
  await page.goto(SHOP);
  await expect.poll(() => extension.cardText(page)).toBe('Напоминание');
});

test('переключатель прячет и возвращает карточку, метка остаётся', async ({ extension }) => {
  const page = await extension.visit(SHOP);
  const popup = await extension.openPopup(SHOP);
  await popup.fill('#text', 'Тихая заметка');
  await expect.poll(() => extension.cardText(page)).toBe('Тихая заметка');

  await popup.uncheck('#show-on-page');
  await expect.poll(() => extension.cardText(page)).toBeNull();
  expect(await extension.badges()).toEqual(['1']);
  await popup.check('#show-on-page');
  await expect.poll(() => extension.cardText(page)).toBe('Тихая заметка');
});

test('удалённую заметку можно вернуть', async ({ extension }) => {
  const page = await extension.visit(SHOP);
  const popup = await extension.openPopup(SHOP);
  await popup.fill('#text', 'Важное');
  await expect.poll(() => extension.cardText(page)).toBe('Важное');

  await popup.click('#delete');
  await expect(popup.locator('#text')).toHaveValue('');
  await expect.poll(() => extension.cardText(page)).toBeNull();
  await popup.click('#undo');
  await expect(popup.locator('#text')).toHaveValue('Важное');
  await expect.poll(() => extension.cardText(page)).toBe('Важное');

  await popup.click('#delete');
  await popup.fill('#text', 'Новое');
  await expect(popup.locator('#undo')).toBeHidden();
  await popup.fill('#text', '   ');
  await expect(popup.locator('#count')).toHaveText('');
  await expect.poll(() => extension.badges()).toEqual([]);
});

test('список: поиск, кириллические домены, переход к сайту', async ({ extension }) => {
  for (const [url, text] of [
    [SHOP, 'Отчёт в папке'],
    ['http://xn--e1afmkfd.test/', 'Второй'],
  ] as const) {
    const popup = await extension.openPopup(url);
    await popup.fill('#text', text);
    await expect(popup.locator('#status')).toHaveText('Сохранено');
    await popup.close();
  }
  const popup = await extension.openPopup('chrome://settings/');
  await expect(popup.locator('#unsupported')).toBeVisible();
  await popup.click('#tab-all');
  await expect(popup.locator('.row-site')).toHaveText(['пример.test', 'shop.test']);

  await popup.fill('#search', 'ОТЧЕТ');
  await expect(popup.locator('.row-site')).toHaveText(['shop.test']);
  await popup.fill('#search', 'нет такого');
  await expect(popup.locator('#no-matches')).toBeVisible();
  await popup.fill('#search', 'пример');
  await expect(popup.locator('.row-site')).toHaveText(['пример.test']);

  const opened = extension.context.waitForEvent('page');
  await popup.click('.row-open');
  await expect(await opened).toHaveURL('http://xn--e1afmkfd.test/');
});

test('карточка оформлена даже на сайте со строгой политикой безопасности', async ({
  extension,
}, info) => {
  const popup = await extension.openPopup('http://strict.test/');
  await popup.fill('#text', 'Строгий сайт');
  await expect(popup.locator('#status')).toHaveText('Сохранено');
  const page = await extension.visit('http://strict.test/');
  await expect.poll(() => extension.cardText(page)).toBe('Строгий сайт');
  await page.waitForTimeout(300);
  await page.screenshot({ path: info.outputPath('card.png') });
  // Клик попадает в кнопку, только если стили карточки применились.
  await extension.closeCard(page);
  await expect.poll(() => extension.cardText(page)).toBeNull();
});

test('нажатие на значок открывает заметку именно этого сайта', async ({ extension }) => {
  const page = await extension.visit(SHOP);
  const inPopup = await extension.clickIcon(SHOP);
  await expect
    .poll(() => inPopup("document.querySelector('#site-name').textContent"))
    .toBe('shop.test');
  await inPopup(`
    const field = document.querySelector('#text');
    field.value = 'Из настоящего окна';
    field.dispatchEvent(new Event('input'));
  `);
  await expect.poll(() => extension.cardText(page)).toBe('Из настоящего окна');
});
