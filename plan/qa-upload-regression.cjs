const { chromium } = require('C:/Users/HP/AppData/Roaming/npm/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const photo = 'assets/JOPEEM_logo-compressed.jpg';
  try {
    for (const width of [320, 390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: width === 320 ? 640 : 800 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => sessionStorage.setItem('jopeem-dashboard-session', 'qa-session'));
      await page.route('https://script.google.com/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"products":[]}' }));
      await page.goto('http://127.0.0.1:8080/admin-products.html');
      await page.locator('.product-admin-ready').waitFor();
      await page.locator('#staff-product-photos').setInputFiles(photo);
      await page.locator('#staff-photo-status.success').waitFor();
      if (await page.locator('.staff-photo-card img').count() !== 1) throw new Error(`Preview missing at ${width}px`);
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      if (!(await page.locator('.upload-stage[data-step="1"]').isVisible())) throw new Error(`Next blocked at ${width}px`);
      await page.getByRole('button', { name: 'Back', exact: true }).click();
      if (!(await page.getByRole('button', { name: /Add another photo/ }).isVisible())) throw new Error(`Add photo missing at ${width}px`);
      const chooser = page.waitForEvent('filechooser');
      await page.getByRole('button', { name: /Add another photo/ }).click();
      await (await chooser).setFiles(photo);
      await page.locator('#staff-photo-status.success').waitFor();
      if (await page.locator('.staff-photo-card').count() !== 2) throw new Error(`Second preview missing at ${width}px`);
      const photoFits = await page.locator('.upload-stage[data-step="0"]').evaluate(stage => {
        const pager = stage.querySelector('.photo-pager').getBoundingClientRect();
        const add = stage.querySelector('.add-another-photo').getBoundingClientRect();
        return stage.scrollHeight <= stage.clientHeight + 1 && pager.height > 0 && pager.bottom <= add.top && add.bottom <= stage.getBoundingClientRect().bottom;
      });
      if (!photoFits) throw new Error(`Second photo controls clipped at ${width}px`);
      if (width === 320) await page.screenshot({ path: 'C:/Users/HP/AppData/Local/Temp/jopeem-upload-fixed-320.png' });
      const bounds = await page.evaluate(() => {
        const nav = document.querySelector('.product-admin-nav').getBoundingClientRect();
        const brand = document.querySelector('.product-admin-brand').getBoundingClientRect();
        return { scrollWidth: document.documentElement.scrollWidth, innerWidth, navLeft: nav.left, navRight: nav.right, brandRight: brand.right };
      });
      if (bounds.scrollWidth > width || bounds.navRight > width || bounds.brandRight > bounds.navLeft) throw new Error(`Header overflow at ${width}px: ${JSON.stringify(bounds)}`);
      if (errors.length) throw new Error(`Page error at ${width}px: ${errors.join('; ')}`);
      console.log(`${width}px: preview, next, second photo, header passed`);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
