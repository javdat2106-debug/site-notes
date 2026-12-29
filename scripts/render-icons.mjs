// Рисует PNG-иконки всех размеров из scripts/icon.svg: Chrome не принимает SVG в манифесте.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const svg = await readFile(new URL('icon.svg', import.meta.url), 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();

for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`,
  );
  const path = fileURLToPath(new URL(`../public/icons/${size}.png`, import.meta.url));
  await page.screenshot({ path, omitBackground: true });
  console.log(path);
}

await browser.close();
