const { chromium } = require('C:/Users/HP/AppData/Roaming/npm/node_modules/playwright-core');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { noDefaults: true });
  const context = browser.contexts()[0];
  const page = await context.newPage();
  try {
    await page.addInitScript(() => sessionStorage.setItem('jopeem-dashboard-session', 'visual-test-session'));
    await page.route('https://script.google.com/**', async route => {
      const action = new URLSearchParams(route.request().postData() || '').get('action');
      const data = action === 'reviewProducts'
        ? { success: true, products: [] }
        : { success: true, summary: { total: 0, averageRating: 0, fiveStar: 0, lowRatings: 0 }, ratings: {}, types: {}, branches: {}, feedback: [] };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 });
      await page.goto('http://127.0.0.1:8080/admin-products.html');
      await page.locator('#staff-product-form').waitFor();
      const metrics = await page.evaluate(() => ({
        width: innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        formVisible: !!document.querySelector('#staff-product-form'),
        accessGateHidden: document.querySelector('#product-access-gate').hidden
      }));
      await page.screenshot({ path: `plan/admin-products-${width}.png`, fullPage: true });
      console.log('product page', JSON.stringify(metrics));
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:8080/dashboard.html');
    await page.locator('.admin-product-link').waitFor();
    console.log('dashboard link', JSON.stringify(await page.locator('.admin-product-link').evaluate(el => ({ href: el.getAttribute('href'), visible: !!el.getClientRects().length }))));
    await page.screenshot({ path: 'plan/admin-dashboard-mobile.png', fullPage: true });
    const signedOutPage = await context.newPage();
    try {
      await signedOutPage.goto('http://127.0.0.1:8080/admin-products.html');
      console.log('signed-out gate', JSON.stringify(await signedOutPage.evaluate(() => ({
        gateVisible: !document.querySelector('#product-access-gate').hidden,
        workspaceHidden: document.querySelector('#product-workspace').hidden,
        signInLink: document.querySelector('#product-access-gate a').getAttribute('href')
      }))));
    } finally {
      await signedOutPage.close();
    }
  } finally {
    await page.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
