const { chromium } = require('C:/Users/HP/AppData/Roaming/npm/node_modules/playwright-core');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222', { noDefaults: true });
  const context = browser.contexts()[0];
  const page = await context.newPage();
  try {
    await page.addInitScript(() => sessionStorage.setItem('jopeem-dashboard-session', 'visual-test-session'));
    await page.route('https://script.google.com/**', route => {
      const action = new URLSearchParams(route.request().postData() || '').get('action');
      const data = action === 'reviewProducts' ? { success: true, products: [1, 2].map(id => ({ id, name: `Sample product ${id}`, details: '100 ml', images: [] })) } : { success: true };
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    });
    for (const [width, height] of [[1440, 900], [390, 844], [375, 667], [320, 640], [320, 568]]) {
      await page.setViewportSize({ width, height });
      await page.goto('http://127.0.0.1:8080/admin-products.html');
      await page.locator('.product-admin-ready').waitFor();
      const steps = [];
      for (let step = 0; step < 4; step++) {
        if (step === 1) {
          await page.locator('#staff-product-name').fill('Visual test product');
          await page.getByRole('button', { name: 'Next', exact: true }).click();
        } else if (step === 2) {
          await page.locator('#staff-product-category').selectOption('Cosmetics');
          await page.getByRole('button', { name: 'Next', exact: true }).click();
        } else if (step === 3) {
          const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
          await page.locator('#staff-product-photos').setInputFiles(Array.from({ length: 5 }, (_, index) => ({ name: `sample-${index + 1}.png`, mimeType: 'image/png', buffer: image })));
          await page.getByRole('button', { name: 'Next photo' }).click();
          if (width === 320) await page.screenshot({ path: 'C:/Users/HP/AppData/Local/Temp/jopeem-upload-photos-320.png' });
          const photoFits = await page.locator('.upload-stage[data-step="2"]').evaluate(element => element.scrollHeight <= element.clientHeight + 1 && !!element.querySelector('.photo-pager') && element.querySelectorAll('.staff-photo-card:not([hidden])').length === 1);
          if (!photoFits) throw new Error(`Photo stage clipped at ${width}x${height}`);
          await page.getByRole('button', { name: 'Next', exact: true }).click();
        }
        const result = await page.evaluate(() => {
          const stage = document.querySelector('.upload-stage:not([hidden])');
          const nav = document.querySelector('.upload-stage-nav');
          const card = document.querySelector('.product-upload-card');
          const bounds = element => { const r = element.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; };
          return { step: stage?.dataset.step || null, stageContentFits: stage ? stage.scrollHeight <= stage.clientHeight + 1 : false, files: document.querySelector('#staff-product-photos')?.files.length, document: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }, viewport: { width: innerWidth, height: innerHeight }, card: card && bounds(card), nav: nav && bounds(nav), stage: stage && bounds(stage) };
        });
        if (!result.stage || !result.stageContentFits || result.document.width > width || result.document.height > height + 1 || result.nav.bottom > height || result.nav.left < 0 || result.nav.right > width) throw new Error(`Overflow or missing stage at ${width}x${height}, step ${step}: ${JSON.stringify(result)}`);
        steps.push(result);
        if (width === 320 && step === 2) await page.screenshot({ path: 'C:/Users/HP/AppData/Local/Temp/jopeem-upload-320.png' });
      }
      await page.getByRole('button', { name: 'Review queue' }).click();
      const review = await page.locator('#staff-product-review').isVisible();
      const reviewFits = await page.locator('#staff-product-review-list').evaluate(element => element.scrollHeight <= element.clientHeight + 1 && element.querySelectorAll('.staff-review-item:not([hidden])').length === 1);
      if (!reviewFits) throw new Error(`Review queue clipped at ${width}x${height}`);
      console.log(JSON.stringify({ width, height, review, steps }));
    }
    const signedOut = await context.newPage();
    try {
      await signedOut.setViewportSize({ width: 320, height: 568 });
      await signedOut.goto('http://127.0.0.1:8080/admin-products.html');
      const bounds = await signedOut.evaluate(() => ({ width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight, gate: !document.querySelector('#product-access-gate').hidden }));
      if (bounds.width > 320 || bounds.height > 568 || !bounds.gate) throw new Error(`Signed-out page overflow: ${JSON.stringify(bounds)}`);
      console.log('signed-out', JSON.stringify(bounds));
    } finally { await signedOut.close(); }
  } finally {
    await page.close();
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
