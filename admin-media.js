(() => {
  const endpoint = 'https://script.google.com/macros/s/AKfycbwt77YE3EHukWLKugkTHCh4Qty5oKSKxKv9o7F3OMEBpLqwmnYJPJd52BCxr4xqyXDl8g/exec';
  const $ = id => document.getElementById(id);
  let products = [];
  const token = () => localStorage.getItem('jopeem-dashboard-session') || sessionStorage.getItem('jopeem-dashboard-session') || '';
  const status = (message, kind = '') => { const element = $('media-status'); element.textContent = message; element.className = `form-status${kind ? ` ${kind}` : ''}`; element.hidden = !message; };
  const node = (tag, className, text) => { const element = document.createElement(tag); if (className) element.className = className; if (text) element.textContent = text; return element; };
  async function script(action, fields = {}) {
    const response = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ action, token: token(), ...fields }) });
    if (!response.ok) throw new Error('Staff service is unavailable. Please retry.');
    const result = await response.json();
    if (result.unauthorized) throw new Error('Your staff session expired. Sign in again.');
    if (!result.success) throw new Error(result.message || 'Could not load uploaded products.');
    return result;
  }
  function render() {
    const query = $('media-search').value.trim().toLowerCase();
    const matches = products.filter(product => product.name.toLowerCase().includes(query));
    $('media-count').textContent = `${matches.length} uploaded ${matches.length === 1 ? 'product' : 'products'}`;
    const target = $('media-products'); target.replaceChildren();
    if (!matches.length) { target.append(node('p', 'media-empty', query ? 'No uploaded products match this search.' : 'No staff-uploaded product photos are available.')); return; }
    matches.forEach(product => {
      const card = node('article', 'media-product');
      const head = node('div', 'media-product-head');
      head.append(node('h2', '', product.name), node('span', '', product.status === 'pending' ? 'Awaiting review' : product.category));
      card.append(head, node('p', '', product.details || `${product.images.length} photo ${product.images.length === 1 ? 'view' : 'views'}`));
      const grid = node('div', 'media-images');
      product.images.forEach(image => {
        const figure = node('figure', 'media-image');
        const picture = node('img'); picture.src = image.url; picture.alt = `${product.name}, ${image.label || 'product'} view`; picture.loading = 'lazy';
        const button = node('button', '', 'Remove photo'); button.type = 'button';
        button.addEventListener('click', () => removePhoto(product, image, button));
        figure.append(picture, node('figcaption', '', image.label || 'Product view'), button); grid.append(figure);
      });
      card.append(grid); target.append(card);
    });
  }
  async function load(keepStatus = false) {
    if (!keepStatus) status('Loading uploaded products…');
    try {
      const result = await script('manageProducts');
      products = Array.isArray(result.products) ? result.products : [];
      render(); if (!keepStatus) status('');
    } catch (error) { status(error.message, 'error'); }
  }
  async function removePhoto(product, image, button) {
    const last = product.images.length === 1;
    if (!confirm(last ? `Remove the only staff-uploaded photo of ${product.name}? This will hide an upload-only listing; an earlier catalogue photo may remain.` : `Remove the ${image.label || 'selected'} photo from ${product.name}?`)) return;
    button.disabled = true; status('Removing photo…');
    try {
      const response = await fetch('/api/remove-product-image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: token(), productId: product.id, imageUrl: image.url }) });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.message || 'The photo could not be removed.');
      status(result.assetRemoved ? (result.hidden ? 'Photo removed. Its staff-uploaded listing is hidden; an earlier catalogue photo may remain.' : 'Photo removed from the product.') : result.message, result.assetRemoved ? 'success' : 'error');
      await load(true);
    } catch (error) { status(error.message, 'error'); button.disabled = false; }
  }
  $('media-search').addEventListener('input', render);
  $('media-refresh').addEventListener('click', load);
  if (!token()) { $('media-gate').querySelector('h2').textContent = 'Sign in to manage product photos.'; return; }
  script('validateSession').then(() => { $('media-gate').hidden = true; $('media-workspace').hidden = false; load(); }).catch(error => { $('media-gate').querySelector('h2').textContent = 'We could not verify your sign-in'; $('media-gate').querySelector('p:not(.eyebrow)').textContent = `${error.message} Return to the staff dashboard, sign in again, and reopen this page.`; });
})();
