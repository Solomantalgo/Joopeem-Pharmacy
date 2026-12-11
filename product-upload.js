(() => {
  const imageLabels = ['Front', 'Back', 'Side', 'Ingredients', 'Other'];
  const categories = ['Cosmetics', 'Sundries', 'Diagnostics', 'Medical Devices'];
  const endpoint = 'https://script.google.com/macros/s/AKfycbwt77YE3EHukWLKugkTHCh4Qty5oKSKxKv9o7F3OMEBpLqwmnYJPJd52BCxr4xqyXDl8g/exec';
  let selectedFiles = [];
  let staticProductCategories = new Map();
  let categoryGroups = {};
  let submitting = false;
  let uploadedPhotoReceipt = null;

  const node = (tag, attrs = {}, text = '') => {
    const element = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'className') element.className = value;
      else if (key === 'text') element.textContent = value;
      else if (key.startsWith('aria-') || key.startsWith('data-') || ['type', 'value', 'name', 'for', 'id', 'alt', 'src', 'accept', 'multiple', 'required'].includes(key)) element.setAttribute(key, value);
    });
    if (text) element.textContent = text;
    return element;
  };
  const setStatus = (element, message, kind = '') => {
    element.textContent = message;
    element.className = `form-status${kind ? ` ${kind}` : ''}`;
    element.hidden = !message;
  };
  async function api(action, fields = {}) {
    const response = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ action, ...fields }) });
    const result = await response.json();
    if (!response.ok) throw new Error('The request could not be completed.');
    if (result.unauthorized) throw new Error('Your staff session expired. Sign in again and retry.');
    return result;
  }
  async function uploadPhotos(token, images) {
    const response = await fetch('/api/upload-product-images', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, images })
    });
    const result = await response.json();
    if (!response.ok || !result.success || !Array.isArray(result.images)) throw new Error(result.message || 'Photos could not be saved to the site. Please retry.');
    return result.images;
  }
  function createPanel() {
    const view = document.getElementById('product-workspace');
    if (!view || document.getElementById('staff-product-tools')) return;
    const upload = node('section', { id: 'staff-product-tools', className: 'report-card product-upload-card', 'aria-labelledby': 'product-upload-heading' });
    upload.innerHTML = '<p class="eyebrow">Catalogue update</p><h2 id="product-upload-heading">Add a product</h2><p class="intro">Use the name and pack details printed on the package. One clear photo is enough; add more views when useful.</p><form id="staff-product-form" class="staff-product-form"><label for="staff-product-name">Product name</label><input id="staff-product-name" maxlength="120" required placeholder="Name as printed on the package"><label for="staff-product-details">Strength, weight, volume or pack size <span>(optional)</span></label><input id="staff-product-details" maxlength="240" placeholder="For example, 500 mg · 30 tablets · 100 g"><label for="staff-product-category">Category</label><select id="staff-product-category" required><option value="" selected disabled>Choose a category</option><option>Cosmetics</option><option>Sundries</option><option>Diagnostics</option><option>Medical Devices</option><option value="recommend">Recommend a category for me</option></select><label for="staff-product-group">Subcategory</label><select id="staff-product-group" aria-label="Choose product subcategory"><option value="">Use the standard category group</option></select><p class="upload-help">Product name, package details and photos are public in the catalogue. A category recommendation stays private until staff assign the best category.</p><label for="staff-product-photos">Package photos <span>(1–5 images, JPEG, PNG or WebP)</span></label><input id="staff-product-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple required><div id="staff-photo-preview" class="staff-photo-preview" aria-live="polite"></div><p id="staff-product-status" class="form-status" role="status" hidden></p><button class="button primary" id="staff-product-submit" type="submit">Upload product</button></form>';
    upload.querySelector('.intro').textContent = 'Use the details printed on the package. One clear front photo is enough; add other views when they help customers.';
    const pickerInput = upload.querySelector('#staff-product-photos');
    const picker = node('div', { className: 'product-photo-picker' });
    picker.append(node('span', { className: 'product-photo-picker-icon', 'aria-hidden': 'true' }, '+'), node('strong', {}, 'Choose product photos'), node('small', {}, 'Start with the front. Add back, side or ingredients if useful.'), pickerInput);
    upload.querySelector('#staff-photo-preview').before(picker);
    const review = node('section', { id: 'staff-product-review', className: 'report-card product-review-card', 'aria-labelledby': 'staff-product-review-heading' });
    review.innerHTML = '<div class="recent-head"><div><p class="eyebrow">Staff review</p><h2 id="staff-product-review-heading">Category recommendations</h2></div><button id="staff-refresh-review" class="button outline" type="button">Refresh queue</button></div><p id="staff-product-review-status" class="form-status" role="status" hidden></p><div id="staff-product-review-list" class="staff-product-review-list"><p class="no-data">Loading recommendations…</p></div>';
    view.append(review);
    view.insertBefore(upload, review);
    bindUpload(upload);
    loadProductTaxonomy(upload);
    bindReview(review);
    loadReview();
  }
  async function loadProductTaxonomy(panel) {
    const categorySelect = panel.querySelector('#staff-product-category');
    const groupSelect = panel.querySelector('#staff-product-group');
    try {
      const response = await fetch('assets/source-data.md');
      if (!response.ok) return;
      const markdown = await response.text();
      let category = '';
      let group = '';
      markdown.split(/\r?\n/).forEach(line => {
        const categoryMatch = line.match(/^### (Cosmetics|Sundries|Diagnostics|Medical Devices) \(/);
        const groupMatch = line.match(/^#### (.+?) \(\d+\)$/);
        if (categoryMatch) { category = categoryMatch[1]; group = ''; categoryGroups[category] = []; }
        else if (groupMatch && category) { group = groupMatch[1]; categoryGroups[category].push(group); }
        else if (line.startsWith('- ') && category) staticProductCategories.set(line.slice(2).trim().toLowerCase(), category);
      });
    } catch (error) { console.warn('Product categories could not be loaded.', error); }
    const updateGroups = () => {
      groupSelect.replaceChildren();
      const defaultOption = node('option', { value: '' }, 'Use the standard category group');
      groupSelect.append(defaultOption);
      (categoryGroups[categorySelect.value] || []).forEach(group => groupSelect.append(node('option', { value: group }, group)));
      groupSelect.disabled = categorySelect.value === 'recommend' || !categorySelect.value;
      if (categorySelect.value === 'recommend') { groupSelect.replaceChildren(node('option', { value: '' }, 'Staff will choose after review')); }
    };
    categorySelect.addEventListener('change', updateGroups);
    updateGroups();
  }  function showPreviews() {
    const target = document.getElementById('staff-photo-preview');
    target.replaceChildren();
    selectedFiles.forEach((file, index) => {
      const card = node('figure', { className: 'staff-photo-card' });
      const image = node('img', { alt: `Preview of ${file.name}` });
      image.src = URL.createObjectURL(file);
      image.onload = () => URL.revokeObjectURL(image.src);
      const controls = node('div', { className: 'staff-photo-meta' });
      const label = node('label', { for: `staff-photo-label-${index}` }, `Photo ${index + 1} view`);
      const select = node('select', { id: `staff-photo-label-${index}`, 'aria-label': `Photo ${index + 1} view` });
      imageLabels.forEach(value => {
        const option = node('option', { value }, value);
        if (index === 0 && value === 'Front') option.selected = true;
        if (index > 0 && value === 'Other') option.selected = true;
        select.append(option);
      });
      select.value = index === 0 ? 'Front' : 'Other';
      controls.append(label, select);
      card.append(image, controls);
      target.append(card);
    });
  }
  function bindUpload(panel) {
    const form = panel.querySelector('#staff-product-form');
    const input = panel.querySelector('#staff-product-photos');
    const status = panel.querySelector('#staff-product-status');
    const submit = panel.querySelector('#staff-product-submit');
    input.addEventListener('change', () => {
      selectedFiles = Array.from(input.files || []);
      uploadedPhotoReceipt = null;
      if (selectedFiles.length > 5) {
        selectedFiles = [];
        input.value = '';
        setStatus(status, 'Choose no more than five product photos.', 'error');
      } else setStatus(status, '');
      showPreviews();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submitting) return;
      const name = panel.querySelector('#staff-product-name').value.trim();
      const category = panel.querySelector('#staff-product-category').value;
      const group = panel.querySelector('#staff-product-group').value;
      if (!selectedFiles.length || selectedFiles.length > 5) return setStatus(status, 'Add between one and five product photos.', 'error');
      if (!name || !category) return setStatus(status, 'Enter a product name and choose a category option.', 'error');
      const existingCategory = staticProductCategories.get(name.trim().toLowerCase());
      if (existingCategory && category !== 'recommend' && existingCategory !== category) return setStatus(status, 'This product is already in ' + existingCategory + '. Choose that category to add photos to the existing listing.', 'error');
      submitting = true;
      submit.disabled = true;
      setStatus(status, 'Preparing package photos...', 'sending');
      try {
        const token = window.sessionStorage.getItem('jopeem-dashboard-session') || '';
        if (!uploadedPhotoReceipt) {
          const prepared = await Promise.all(selectedFiles.map(async (file, index) => ({
            label: panel.querySelector(`#staff-photo-label-${index}`).value,
            data: await prepareImage(file)
          })));
          setStatus(status, 'Saving photos to the website...', 'sending');
          uploadedPhotoReceipt = await uploadPhotos(token, prepared);
        }
        const images = uploadedPhotoReceipt.map((image, index) => ({
          url: image.url,
          label: panel.querySelector(`#staff-photo-label-${index}`).value
        }));
        setStatus(status, 'Saving product details...', 'sending');
        const result = await api('addProduct', { token: window.sessionStorage.getItem('jopeem-dashboard-session') || '', product: JSON.stringify({
          name,
          details: panel.querySelector('#staff-product-details').value.trim(),
          category,
          group,
          images
        }) });
        if (!result.success) throw new Error(result.message || 'The product could not be saved.');
        form.reset();
        panel.querySelector('#staff-product-category').dispatchEvent(new Event('change'));
        selectedFiles = [];
        uploadedPhotoReceipt = null;
        showPreviews();
        setStatus(status, result.pending ? 'Saved for category review. It will appear after staff assign its category and the photos finish publishing.' : (result.updated || existingCategory ? 'Photo views added. The site will display them after the photo deployment finishes.' : 'Product saved. Its photos will appear when the site deployment finishes.'), 'success');
        if (result.pending) loadReview();
      } catch (error) {
        setStatus(status, error.message || 'Upload failed. Your product details and photo selection are still here; retry when ready.', 'error');
      } finally {
        submitting = false;
        submit.disabled = false;
      }
    });
  }
  function prepareImage(file) {
    return new Promise((resolve, reject) => {
      const source = new Image();
      const objectUrl = URL.createObjectURL(file);
      source.onload = () => {
        const scale = Math.min(1, 1600 / Math.max(source.naturalWidth, source.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
        const context = canvas.getContext('2d', { alpha: false });
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objectUrl);
        let quality = 0.84;
        const encode = () => {
          canvas.toBlob(blob => {
            if (!blob) return reject(new Error('This image format could not be prepared.'));
            if (blob.size > 560000) {
              if (quality > 0.52) {
                quality -= 0.08;
                return encode();
              }
              if (canvas.width > 640 || canvas.height > 640) {
                canvas.width = Math.max(1, Math.round(canvas.width * 0.8));
                canvas.height = Math.max(1, Math.round(canvas.height * 0.8));
                context.fillStyle = '#fff';
                context.fillRect(0, 0, canvas.width, canvas.height);
                context.drawImage(source, 0, 0, canvas.width, canvas.height);
                quality = 0.8;
                return encode();
              }
            }
            if (blob.size > 560000) return reject(new Error('A photo is too large after preparation. Choose a smaller image.'));
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Could not read a selected photo.'));
            reader.readAsDataURL(blob);
          }, 'image/jpeg', quality);
        };
        encode();
      };
      source.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('One selected file is not a readable image.')); };
      source.src = objectUrl;
    });
  }
  function bindReview(panel) {
    panel.querySelector('#staff-refresh-review').addEventListener('click', loadReview);
    panel.addEventListener('click', event => {
      const button = event.target.closest('[data-publish-product]');
      if (!button || button.disabled) return;
      const row = button.closest('.staff-review-item');
      const category = row.querySelector('select').value;
      if (!category) return;
      button.disabled = true;
      api('approveProduct', { token: window.sessionStorage.getItem('jopeem-dashboard-session') || '', productId: button.dataset.publishProduct, category })
        .then(result => { if (!result.success) throw new Error(result.message || 'Could not publish this product.'); setStatus(panel.querySelector('#staff-product-review-status'), 'Product category saved and item published.', 'success'); loadReview(); })
        .catch(error => { button.disabled = false; setStatus(panel.querySelector('#staff-product-review-status'), error.message || 'Could not publish this product.', 'error'); });
    });
  }
  async function loadReview() {
    const target = document.getElementById('staff-product-review-list');
    const status = document.getElementById('staff-product-review-status');
    if (!target || !window.sessionStorage.getItem('jopeem-dashboard-session')) return;
    setStatus(status, 'Loading recommendations…', 'sending');
    try {
      const result = await api('reviewProducts', { token: window.sessionStorage.getItem('jopeem-dashboard-session') || '' });
      if (!result.success) throw new Error(result.message || 'Unable to load recommendations.');
      target.replaceChildren();
      if (!result.products.length) target.append(node('p', { className: 'no-data' }, 'No products are waiting for a category recommendation.'));
      result.products.forEach(product => {
        const item = node('article', { className: 'staff-review-item' });
        const info = node('div');
        info.append(node('strong', {}, product.name), node('p', {}, product.details || 'No pack details provided'));
        const thumbs = node('div', { className: 'staff-review-thumbs' });
        (product.images || []).forEach(image => { const img = node('img', { alt: `${image.label || 'Product'} package view` }); img.src = image.url; thumbs.append(img); });
        const select = node('select', { 'aria-label': `Assign a category to ${product.name}` });
        select.append(node('option', { value: '' }, 'Choose category'));
        categories.forEach(category => select.append(node('option', { value: category }, category)));
        const button = node('button', { className: 'button primary', type: 'button', 'data-publish-product': product.id }, 'Assign category and publish');
        item.append(info, thumbs, select, button);
        target.append(item);
      });
      setStatus(status, '');
    } catch (error) {
      setStatus(status, error.message || 'Could not load recommendations. Refresh to retry.', 'error');
    }
  }
  async function openWorkspace() {
    const gate = document.getElementById('product-access-gate');
    const view = document.getElementById('product-workspace');
    if (!gate || !view) return;
    const token = window.sessionStorage.getItem('jopeem-dashboard-session') || '';
    if (!token) {
      gate.querySelector('h2').textContent = 'Sign in to manage products.';
      gate.querySelector('p:not(.eyebrow)').textContent = 'Use the staff dashboard to sign in, then return to this page.';
      return;
    }
    try {
      const result = await api('feedbackData', { token });
      if (!result.success) throw new Error(result.message || 'Your staff session could not be verified.');
      gate.hidden = true;
      view.hidden = false;
      createPanel();
    } catch (error) {
      gate.querySelector('h2').textContent = 'Staff access could not be verified.';
      gate.querySelector('p:not(.eyebrow)').textContent = error.message || 'Please sign in through the dashboard and try again.';
    }
  }
  document.getElementById('product-admin-logout')?.addEventListener('click', async () => {
    const token = window.sessionStorage.getItem('jopeem-dashboard-session') || '';
    window.sessionStorage.removeItem('jopeem-dashboard-session');
    if (token) { try { await api('logout', { token }); } catch (error) { console.warn('Staff logout could not reach the server.', error); } }
    window.location.href = 'dashboard.html';
  });
  openWorkspace();
})();
