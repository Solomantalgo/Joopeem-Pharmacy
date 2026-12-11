const { chromium } = require('C:/Users/HP/AppData/Roaming/npm/node_modules/playwright-core');
const base = process.argv[2] || 'http://127.0.0.1:8080';

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { noDefaults: true });
  const context = browser.contexts()[0];
  const page = await context.newPage();
  try {
    if (base.startsWith('http://127.0.0.1:')) await page.route('https://script.google.com/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"products":[]}' }));
    await page.goto(`${base}/products.html?category=cosmetics`);
    await page.locator('#product-grid .product-card').first().waitFor();
    const categories = {};
    for (const category of ['Cosmetics', 'Sundries', 'Diagnostics', 'Medical Devices']) {
      await page.evaluate(value => document.querySelector(`#category-nav [data-category="${value}"]`).click(), category);
      categories[category] = await page.evaluate(() => ({
        cards: document.querySelectorAll('#product-grid .product-card').length,
        missingImages: [...document.querySelectorAll('#product-grid .product-card')].filter(card => !card.querySelector('img')).length,
        count: document.querySelector('#result-count').textContent
      }));
      if (categories[category].missingImages || !categories[category].cards) throw new Error(category + ' contains cards without images or no cards.');
    }
    await page.evaluate(() => document.querySelector('#category-nav [data-category="Cosmetics"]').click());
    await page.locator('#product-search').fill('AICHUN COLLAGEN /VIT E SERUM ALOEVERA');
    const hiddenSearch = await page.evaluate(() => ({ cards: document.querySelectorAll('#product-grid .product-card').length, count: document.querySelector('#result-count').textContent }));
    if (hiddenSearch.cards !== 0) throw new Error('An unpictured product appeared in search results.');
    await page.goto(`${base}/index.html#products`);
    const categoryLinks = await page.locator('.homepage-category-card:not(.medicine-category-card) img').count();
    if (categoryLinks !== 4) throw new Error('Homepage category cards changed unexpectedly.');
    console.log(JSON.stringify({ categories, hiddenSearch, homepageCategoryImages: categoryLinks }));
  } finally {
    await page.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
