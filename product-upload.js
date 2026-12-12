(() => {
  const imageLabels = ['Front', 'Back', 'Side', 'Ingredients', 'Other'];
  const categories = ['Cosmetics', 'Sundries', 'Diagnostics', 'Medical Devices'];
  const endpoint = 'https://script.google.com/macros/s/AKfycbwt77YE3EHukWLKugkTHCh4Qty5oKSKxKv9o7F3OMEBpLqwmnYJPJd52BCxr4xqyXDl8g/exec';
  let selectedFiles = [];
  let staticProductCategories = new Map();
  let categoryGroups = {};
  let submitting = false;
  let uploadedPhotoReceipt = null;
  let appendNextPhoto = false;
  function getStaffToken() { try { return localStorage.getItem('jopeem-dashboard-session') || sessionStorage.getItem('jopeem-dashboard-session') || ''; } catch (_) { return sessionStorage.getItem('jopeem-dashboard-session') || ''; } }

  const node = (tag, attrs = {}, text = '') => {
    const element = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (key === 'className') element.className = value;
      else if (key === 'text') element.textContent = value;
      else if (key.startsWith('aria-') || key.startsWith('data-') || ['type', 'value', 'name', 'for', 'id', 'alt', 'src', 'accept', 'multiple', 'required', 'role'].includes(key)) element.setAttribute(key, value);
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
    let result;
    try { result = await response.json(); }
    catch (_) {
      if (response.status === 405 || window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
        throw new Error('Product photo uploads need the live Jopeem site or Vercel development server. This local static preview does not run the upload API.');
      }
      throw new Error(`The photo service returned an unreadable response (${response.status}). Refresh and retry.`);
    }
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
    const addPhoto = node('button', { type: 'button', className: 'add-another-photo' }, '+ Add another photo');
    picker.after(addPhoto);
    addPhoto.hidden = true;
    setupUploadStages(upload);
    const review = node('section', { id: 'staff-product-review', className: 'report-card product-review-card', 'aria-labelledby': 'staff-product-review-heading' });
    review.innerHTML = '<div class="recent-head"><div><p class="eyebrow">Staff review</p><h2 id="staff-product-review-heading">Category recommendations</h2></div><button id="staff-refresh-review" class="button outline" type="button">Refresh queue</button></div><p id="staff-product-review-status" class="form-status" role="status" hidden></p><div id="staff-product-review-list" class="staff-product-review-list"><p class="no-data">Loading recommendations…</p></div>';
    view.append(review);
    view.insertBefore(upload, review);
    setupWorkspaceViews(view, upload, review);
    bindUpload(upload);
    loadProductTaxonomy(upload);
    bindReview(review);
    loadReview();
  }
  function setupUploadStages(panel) {
    const form = panel.querySelector('#staff-product-form');
    const byId = id => panel.querySelector(`#${id}`);
    const stages = [
      ['Package photos', ['staff-product-photos', 'staff-photo-preview']],
      ['Package details', ['staff-product-name', 'staff-product-details']],
      ['Choose a category', ['staff-product-category', 'staff-product-group']],
      ['Check and upload', ['staff-product-status', 'staff-product-submit']]
    ];
    const stageNodes = stages.map(([title, ids], index) => {
      const stage = node('div', { className: 'upload-stage', 'data-step': String(index) });
      stage.append(node('h3', {}, title));
      ids.forEach(id => {
        const element = byId(id);
        const label = element.id === 'staff-photo-preview' || element.id === 'staff-product-status' || element.id === 'staff-product-submit' ? null : form.querySelector(`label[for="${id}"]`);
        if (label) stage.append(label);
        stage.append(id === 'staff-product-photos' ? element.closest('.product-photo-picker') : element);
      });
      if (index === 0) {
        stage.append(form.querySelector('.add-another-photo'));
        stage.append(node('p', { id: 'staff-photo-status', className: 'form-status', role: 'status', hidden: true }));
      }
      if (index === 2) stage.append(form.querySelector('.upload-help'));
      if (index === 3) stage.insertBefore(node('div', { id: 'staff-product-summary', className: 'upload-summary' }), byId('staff-product-status'));
      stage.hidden = index !== 0;
      return stage;
    });
    const nav = node('div', { className: 'upload-stage-nav' });
    const back = node('button', { type: 'button', className: 'button outline' }, 'Back');
    const next = node('button', { type: 'button', className: 'button primary' }, 'Next');
    const indicator = node('span', { className: 'upload-step-indicator', 'aria-live': 'polite' });
    nav.append(back, indicator, next);
    form.replaceChildren(...stageNodes, nav);
    let current = 0;
    const show = index => {
      current = index;
      stageNodes.forEach((stage, number) => { stage.hidden = number !== index; });
      back.hidden = index === 0;
      next.hidden = index === stageNodes.length - 1;
      indicator.textContent = `${index + 1} of ${stageNodes.length}`;
      panel.querySelector('.upload-progress-fill').style.width = `${((index + 1) / stageNodes.length) * 100}%`;
      if (index === 3) {
        const summary = byId('staff-product-summary');
        summary.replaceChildren();
        const values = [
          ['Product', byId('staff-product-name').value.trim()],
          ['Pack details', byId('staff-product-details').value.trim() || 'Not provided'],
          ['Category', byId('staff-product-category').selectedOptions[0]?.textContent || 'Not selected'],
          ['Photos', `${selectedFiles.length} selected`]
        ];
        values.forEach(([label, value]) => {
          const row = node('div'); row.append(node('span', {}, label), node('strong', {}, value)); summary.append(row);
        });
      }
    };
    back.addEventListener('click', () => show(Math.max(0, current - 1)));
    next.addEventListener('click', () => {
      if (current === 0 && !panel.dataset.photosReady) {
        setStatus(byId('staff-photo-status'), 'Choose photos and wait for their previews to finish before continuing.', 'error');
        show(0); return;
      }
      if (current === 1 && !byId('staff-product-name').reportValidity()) return;
      if (current === 2 && !byId('staff-product-category').value) { setStatus(byId('staff-product-status'), 'Choose a category or ask staff for a recommendation.', 'error'); return; }
      show(Math.min(stageNodes.length - 1, current + 1));
    });
    const progress = node('div', { className: 'upload-progress', 'aria-hidden': 'true' });
    progress.append(node('span', { className: 'upload-progress-fill' }));
    form.before(progress);
    panel.showUploadStep = show;
    show(0);
  }
  function setupWorkspaceViews(view, upload, review) {
    const tabs = node('div', { className: 'product-workspace-tabs', 'aria-label': 'Product workspace views' });
    const addTab = node('button', { type: 'button', 'aria-pressed': 'true' }, 'Add product');
    const reviewTab = node('button', { type: 'button', 'aria-pressed': 'false' }, 'Review queue');
    const switchTo = showReview => {
      upload.hidden = showReview;
      review.hidden = !showReview;
      addTab.setAttribute('aria-pressed', String(!showReview));
      reviewTab.setAttribute('aria-pressed', String(showReview));
    };
    addTab.addEventListener('click', () => switchTo(false));
    reviewTab.addEventListener('click', () => switchTo(true));
    tabs.append(addTab, reviewTab);
    view.insertBefore(tabs, upload);
    switchTo(window.location.hash === '#review');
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
    makeCatalogueSelect(categorySelect, 'Choose a category');
    makeCatalogueSelect(groupSelect, 'Choose a subcategory');
    categorySelect.addEventListener('change', () => refreshCatalogueSelect(groupSelect));
    groupSelect.addEventListener('change', () => refreshCatalogueSelect(groupSelect));
  }  function showPreviews() {
    const target = document.getElementById('staff-photo-preview');
    target.replaceChildren();
    target.closest('.upload-stage')?.classList.toggle('has-photos', selectedFiles.length > 0);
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
    if (selectedFiles.length > 1) {
      const cards = Array.from(target.querySelectorAll('.staff-photo-card'));
      const pager = node('div', { className: 'photo-pager' });
      const previous = node('button', { type: 'button', className: 'button outline' }, 'Previous photo');
      const count = node('span', { 'aria-live': 'polite' });
      const next = node('button', { type: 'button', className: 'button outline' }, 'Next photo');
      let current = 0;
      const show = index => {
        current = index;
        cards.forEach((card, number) => { card.hidden = number !== index; });
        count.textContent = `${index + 1} of ${cards.length}`;
        previous.disabled = index === 0;
        next.disabled = index === cards.length - 1;
      };
      previous.addEventListener('click', () => show(current - 1));
      next.addEventListener('click', () => show(current + 1));
      pager.append(previous, count, next);
      target.append(pager);
      show(0);
    }
    const addPhoto = document.querySelector('.add-another-photo');
    if (addPhoto) addPhoto.hidden = selectedFiles.length === 0 || selectedFiles.length >= 5;
  }
  function makeCatalogueSelect(select, placeholder) {
    if (!select || select.dataset.customized) return;
    select.dataset.customized = 'true';
    select.classList.add('catalogue-native-select');
    select.required = false;
    const wrapper = node('div', { className: 'catalogue-select-wrap' });
    const trigger = node('button', { type: 'button', className: 'catalogue-select-trigger', 'aria-haspopup': 'listbox', 'aria-expanded': 'false' });
    const title = node('span', { className: 'catalogue-select-value' }, placeholder);
    trigger.append(title, node('span', { className: 'catalogue-select-chevron', 'aria-hidden': 'true' }, '⌄'));
    const menu = node('div', { className: 'catalogue-select-menu', role: 'listbox', 'aria-label': placeholder });
    menu.hidden = true;
    wrapper.append(trigger, menu);
    select.after(wrapper);
    const close = () => { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); };
    trigger.addEventListener('click', () => { menu.hidden = !menu.hidden; trigger.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('[role=option]:not([disabled])')?.focus(); });
    menu.addEventListener('click', event => {
      const option = event.target.closest('[data-value]');
      if (!option) return;
      select.value = option.dataset.value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      refreshCatalogueSelect(select); close(); trigger.focus();
    });
    menu.addEventListener('keydown', event => {
      if (event.key === 'Escape') { close(); trigger.focus(); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault(); const options = Array.from(menu.querySelectorAll('[role=option]:not([disabled])'));
        const index = options.indexOf(document.activeElement); options[(index + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length]?.focus();
      }
    });
    wrapper._select = select; wrapper._trigger = trigger; wrapper._menu = menu; wrapper._placeholder = placeholder;
    refreshCatalogueSelect(select);
  }
  function refreshCatalogueSelect(select) {
    const wrapper = select?.nextElementSibling;
    if (!wrapper?.classList.contains('catalogue-select-wrap')) return;
    const current = Array.from(select.options).find(option => option.value === select.value);
    wrapper._trigger.querySelector('.catalogue-select-value').textContent = current?.textContent || wrapper._placeholder;
    wrapper._menu.replaceChildren();
    Array.from(select.options).forEach(option => {
      if (option.disabled && !option.value) return;
      const item = node('button', { type: 'button', role: 'option', 'aria-selected': String(option.value === select.value), 'data-value': option.value }, option.textContent);
      wrapper._menu.append(item);
    });
    wrapper._trigger.disabled = select.disabled;
  }
  function bindUpload(panel) {
    const form = panel.querySelector('#staff-product-form');
    const input = panel.querySelector('#staff-product-photos');
    const status = panel.querySelector('#staff-product-status');
    const photoStatus = panel.querySelector('#staff-photo-status');
    const submit = panel.querySelector('#staff-product-submit');
    panel.querySelector('.add-another-photo').addEventListener('click', () => { appendNextPhoto = true; input.click(); });
    input.addEventListener('change', () => {
      const incoming = Array.from(input.files || []);
      selectedFiles = appendNextPhoto ? [...selectedFiles, ...incoming] : incoming;
      appendNextPhoto = false;
      input.value = '';
      uploadedPhotoReceipt = null;
      delete panel.dataset.photosReady;
      if (selectedFiles.length > 5) {
        selectedFiles = [];
        input.value = '';
        setStatus(photoStatus, 'Choose no more than five product photos.', 'error');
      } else setStatus(photoStatus, selectedFiles.length ? 'Preparing photo previews…' : '');
      showPreviews();
      if (!selectedFiles.length || selectedFiles.length > 5) return;
      Promise.all(selectedFiles.map(prepareImage)).then(() => {
        panel.dataset.photosReady = 'true';
        setStatus(photoStatus, 'Photos ready. Continue to product details.', 'success');
      }).catch(error => setStatus(photoStatus, error.message || 'A selected photo could not be prepared.', 'error'));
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
        const token = getStaffToken();
        if (!uploadedPhotoReceipt) {
          const prepared = await Promise.all(selectedFiles.map(async (file, index) => ({ label: panel.querySelector(`#staff-photo-label-${index}`).value, data: await prepareImage(file) })));
          setStatus(status, 'Saving photos to the website...', 'sending');
          uploadedPhotoReceipt = await uploadPhotos(token, prepared);
        }
        const images = uploadedPhotoReceipt.map((image, index) => ({
          url: image.url,
          label: panel.querySelector(`#staff-photo-label-${index}`).value
        }));
        setStatus(status, 'Saving product details...', 'sending');
        const result = await api('addProduct', { token: getStaffToken(), product: JSON.stringify({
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
        if (!source.naturalWidth || !source.naturalHeight) { URL.revokeObjectURL(objectUrl); reject(new Error(`Could not decode ${file.name}. Choose a JPG, PNG or WebP photo.`)); return; }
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
      source.onerror = async () => {
        URL.revokeObjectURL(objectUrl);
        if (typeof createImageBitmap === 'function') {
          try {
            const bitmap = await createImageBitmap(file);
            const canvas = document.createElement('canvas');
            const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
            canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            canvas.getContext('2d', { alpha: false }).drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
            const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.78));
            if (blob && blob.size <= 560000) { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error(`Could not read ${file.name}.`)); reader.readAsDataURL(blob); return; }
          } catch (_) { /* Report the unsupported format below. */ }
        }
        reject(new Error(`${file.name} is not a supported image. Use JPG, PNG or WebP; HEIC photos should be converted to JPG first.`));
      };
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
      api('approveProduct', { token: getStaffToken(), productId: button.dataset.publishProduct, category })
        .then(result => { if (!result.success) throw new Error(result.message || 'Could not publish this product.'); setStatus(panel.querySelector('#staff-product-review-status'), 'Product category saved and item published.', 'success'); loadReview(); })
        .catch(error => { button.disabled = false; setStatus(panel.querySelector('#staff-product-review-status'), error.message || 'Could not publish this product.', 'error'); });
    });
  }
  function pageReviewItems(target) {
    const items = Array.from(target.querySelectorAll('.staff-review-item'));
    target.querySelector('.review-pager')?.remove();
    if (items.length < 2) return;
    let current = 0;
    const pager = node('div', { className: 'review-pager' });
    const previous = node('button', { type: 'button', className: 'button outline' }, 'Previous');
    const count = node('span', { 'aria-live': 'polite' });
    const next = node('button', { type: 'button', className: 'button outline' }, 'Next');
    const show = index => {
      current = index;
      items.forEach((item, number) => { item.hidden = number !== index; });
      count.textContent = `${index + 1} of ${items.length}`;
      previous.disabled = index === 0;
      next.disabled = index === items.length - 1;
    };
    previous.addEventListener('click', () => show(current - 1));
    next.addEventListener('click', () => show(current + 1));
    pager.append(previous, count, next);
    target.append(pager);
    show(0);
  }
  async function loadReview() {
    const target = document.getElementById('staff-product-review-list');
    const status = document.getElementById('staff-product-review-status');
    if (!target || !getStaffToken()) return;
    setStatus(status, 'Loading recommendations…', 'sending');
    try {
      const result = await api('reviewProducts', { token: getStaffToken() });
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
      pageReviewItems(target);
      setStatus(status, '');
    } catch (error) {
      setStatus(status, error.message || 'Could not load recommendations. Refresh to retry.', 'error');
    }
  }
  async function openWorkspace() {
    const gate = document.getElementById('product-access-gate');
    const view = document.getElementById('product-workspace');
    if (!gate || !view) return;
    const token = getStaffToken();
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
      document.body.classList.add('product-admin-ready');
      createPanel();
    } catch (error) {
      gate.querySelector('h2').textContent = 'Staff access could not be verified.';
      gate.querySelector('p:not(.eyebrow)').textContent = error.message || 'Please sign in through the dashboard and try again.';
    }
  }
  document.getElementById('product-admin-logout')?.addEventListener('click', async () => {
    const token = getStaffToken();
    window.localStorage.removeItem('jopeem-dashboard-session');
    window.sessionStorage.removeItem('jopeem-dashboard-session');
    if (token) { try { await api('logout', { token }); } catch (error) { console.warn('Staff logout could not reach the server.', error); } }
    window.location.href = 'dashboard.html';
  });
  openWorkspace();
})();
