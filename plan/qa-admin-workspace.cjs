const { chromium } = require('C:/Users/HP/AppData/Roaming/npm/node_modules/playwright-core');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe' });
  const imageUrl = '/assets/images/products/uploads/11111111-1111-1111-1111-111111111111.jpg';
  try {
    for (const width of [320, 390, 1280]) {
      const page = await browser.newPage({ viewport: { width, height: 800 } });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.addInitScript(() => localStorage.setItem('jopeem-dashboard-session', 'mock-staff-session'));
      await page.route('https://script.google.com/**', route => {
        const action = new URLSearchParams(route.request().postData() || '').get('action');
        const data = action === 'manageProducts' ? { success: true, products: [{ id: 'sample', name: 'Sample lotion', details: '500 ml', category: 'Cosmetics', status: 'published', images: [{ url: imageUrl, label: 'Front' }] }] } : action === 'feedbackData' ? { success: true, summary: { total: 0 }, feedback: [], ratings: {}, types: {}, branches: {} } : { success: true };
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
      });
      await page.goto('http://127.0.0.1:8080/dashboard.html');
      await page.getByRole('link', { name: /Manage photos/ }).waitFor();
      if (await page.getByRole('link', { name: /Review categories/ }).getAttribute('href') !== 'admin-products.html#review') throw new Error('Review shortcut missing');
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`Dashboard horizontal overflow at ${width}px`);
      await page.getByRole('link', { name: /Manage photos/ }).click();
      await page.getByRole('heading', { name: 'Sample lotion' }).waitFor();
      if (await page.getByRole('button', { name: 'Remove photo' }).count() !== 1) throw new Error('Photo management action missing');
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) throw new Error(`Media horizontal overflow at ${width}px`);
      if (errors.length) throw new Error(errors.join('; '));
      if (width === 320) await page.screenshot({ path: 'C:/Users/HP/AppData/Local/Temp/jopeem-media-admin-320.png' });
      console.log(`${width}px: dashboard and photo library passed`);
      await page.close();
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
