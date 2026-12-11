const { chromium } = require('C:/Users/HP/AppData/Roaming/npm/node_modules/playwright-core');
const siteBase = process.env.SITE_BASE || 'https://jopeempharmacy.com';

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { noDefaults: true });
  const context = browser.contexts()[0];
  const page = await context.newPage();
  try {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      await page.goto(`${siteBase}/admin-products.html`, { waitUntil: 'domcontentloaded' });
      const result = await page.evaluate(() => ({
        title: document.title,
        gateVisible: !document.querySelector('#product-access-gate')?.hidden,
        workspaceHidden: document.querySelector('#product-workspace')?.hidden,
        horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
        signInLink: document.querySelector('#product-access-gate a')?.getAttribute('href')
      }));
      console.log(`admin ${width}`, JSON.stringify(result));
    }
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`${siteBase}/products.html`, { waitUntil: 'domcontentloaded' });
      await page.locator('.product-card').first().waitFor({ timeout: 15000 });
      if (siteBase.startsWith('http://127.0.0.1')) await page.screenshot({ path: `plan/products-mobile-${width}.png` });
      console.log(`catalog ${width}`, JSON.stringify(await page.evaluate(() => ({
      cards: document.querySelectorAll('.product-card').length,
      count: document.querySelector('#result-count')?.textContent,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
      viewportWidth: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      overflowElements: [...document.querySelectorAll('body *')].filter(el => {
        const box = el.getBoundingClientRect();
        return box.right > innerWidth + 1 || box.left < -1;
      }).slice(0, 10).map(el => ({ tag: el.tagName, className: String(el.className).slice(0, 80), width: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right) })),
      headerParts: [...document.querySelector('.site-header').children].map(el => ({ className: el.className, left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right), width: Math.round(el.getBoundingClientRect().width) }))
      }))));
    }
  } finally {
    await page.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
