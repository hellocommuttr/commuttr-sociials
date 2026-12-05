import { chromium, type Browser } from 'playwright';
import type { CardSpec } from '../types.ts';
import { config } from '../config.ts';
import { CARD_HEIGHT, CARD_WIDTH, cardHtml } from './templates.ts';

let browser: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browser || !browser.isConnected()) browser = await chromium.launch();
  return browser;
}

/** Renders a card to a 1080x1350 PNG (Instagram's portrait size, fine on X, LinkedIn and Facebook). */
export async function renderCard(card: CardSpec, type: 'png' | 'jpeg' = 'png'): Promise<Buffer> {
  const page = await (await getBrowser()).newPage({
    viewport: { width: CARD_WIDTH, height: CARD_HEIGHT },
    deviceScaleFactor: 1,
  });
  try {
    await page.setContent(cardHtml(card, config.commuttr.appUrl), { waitUntil: 'networkidle', timeout: 20_000 }).catch(
      // No network for the web font: render with the fallback font rather than not at all.
      () => page.setContent(cardHtml(card, config.commuttr.appUrl), { waitUntil: 'load' }),
    );
    await page.evaluate(() => document.fonts.ready);
    return await page.screenshot(type === 'png' ? { type } : { type, quality: 92 });
  } finally {
    await page.close();
  }
}

export async function closeRenderer(): Promise<void> {
  await browser?.close();
  browser = null;
}
