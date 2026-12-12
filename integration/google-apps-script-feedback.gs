/**
 * Jopeem Pharmacy feedback endpoint and private dashboard API.
 * Bind this Apps Script project to the Google Sheet that stores Feedback.
 */

const FEEDBACK_SHEET_NAME = 'Feedback';
const FEEDBACK_HEADERS = [
  'Timestamp',
  'Rating',
  'Feedback Type',
  'Branch',
  'Comment',
  'Source'
];
const FEEDBACK_TYPES = [
  'Website experience',
  'Product availability',
  'Service experience',
  'Staff/customer care',
  'Other'
];
const FEEDBACK_BRANCHES = [
  'Nyanama Trading Centre',
  'Lebron Shopping Complex, Nalumunye'
];
const DASHBOARD_SESSION_PREFIX = 'jopeem_dashboard_session_';
const DASHBOARD_FAILED_PREFIX = 'jopeem_dashboard_failed_';
const DASHBOARD_FAILED_LIMIT = 5;
const DASHBOARD_COOLDOWN_SECONDS = 300;
const PRODUCT_SHEET_NAME = 'Products';
const PRODUCT_CATEGORIES = ['Cosmetics', 'Sundries', 'Diagnostics', 'Medical Devices'];
const PRODUCT_HEADERS = ['Product ID', 'Created At', 'Name', 'Details', 'Category', 'Group', 'Images JSON', 'Status'];
const PRODUCT_IMAGE_LIMIT = 5;

function doPost(e) {
  const params = e && e.parameter ? e.parameter : {};
  const action = String(params.action || '').trim();

  if (action === 'login') {
    return dashboardLogin_(params);
  }
  if (action === 'feedbackData') {
    return dashboardData_(params);
  }
  if (action === 'validateSession') {
    return validateDashboardSession_(params.token) ? feedbackJson_({ success: true }) : unauthorizedProduct_();
  }
  if (action === 'logout') {
    return dashboardLogout_(params);
  }
  if (action === 'addProduct') {
    return addProduct_(params);
  }
  if (action === 'reviewProducts') {
    return reviewProducts_(params);
  }
  if (action === 'approveProduct') {
    return approveProduct_(params);
  }
  if (action === 'manageProducts') {
    return manageProducts_(params);
  }
  if (action === 'removeProductImage') {
    return removeProductImage_(params);
  }

  return saveFeedback_(params);
}

function doGet(e) {
  const params = e && e.parameter ? e.parameter : {};
  const action = String(params.action || '').trim();

  // Dashboard data/logout can be read through GET when needed, but login
  // deliberately remains POST-only so passwords are not placed in URLs.
  if (action === 'feedbackData') {
    return dashboardData_(params);
  }
  if (action === 'productsData') {
    return publishedProducts_();
  }
  if (action === 'reviewProducts') {
    return reviewProducts_(params);
  }
  if (action === 'logout') {
    return dashboardLogout_(params);
  }

  return feedbackJson_({
    success: false,
    message: 'Unsupported request.'
  });
}

function addProduct_(params) {
  if (!validateDashboardSession_(params.token)) return unauthorizedProduct_();
  const lock = LockService.getScriptLock();
  try {
    const payload = JSON.parse(String(params.product || '{}'));
    const name = String(payload.name || '').trim().slice(0, 120);
    const details = String(payload.details || '').trim().slice(0, 240);
    const requestedCategory = String(payload.category || '').trim();
    const category = PRODUCT_CATEGORIES.indexOf(requestedCategory) !== -1 ? requestedCategory : '';
    const requestedGroup = String(payload.group || '').trim().slice(0, 100);
    const recommendCategory = requestedCategory === 'recommend';
    const imageInputs = Array.isArray(payload.images) ? payload.images : [];
    if (!name) throw new Error('Enter the product name.');
    if (!category && !recommendCategory) throw new Error('Choose a category or request a category recommendation.');
    if (!imageInputs.length || imageInputs.length > PRODUCT_IMAGE_LIMIT) throw new Error('Add between 1 and 5 product photos.');
    if (JSON.stringify(payload).length > 10000) throw new Error('The product information is too large.');

    lock.waitLock(20000);
    const sheet = getProductSheet_();
    const rows = sheet.getDataRange().getValues();
    const normalizedName = normalizeProductName_(name);
    const existingIndex = rows.findIndex(function(row, index) {
      return index > 0 && normalizeProductName_(row[2]) === normalizedName && ['published', 'pending'].indexOf(String(row[7] || '')) !== -1;
    });
    if (existingIndex > 0) {
      const existing = rows[existingIndex];
      if (String(existing[7]) !== 'published' || String(existing[4]) !== category) {
        return feedbackJson_({ success: false, duplicate: true, message: 'This product is already waiting for review or is listed in another category. Check the category and product name.' });
      }
      const oldImages = parseProductImages_(existing[6]);
      if (oldImages.length + imageInputs.length > PRODUCT_IMAGE_LIMIT) {
        return feedbackJson_({ success: false, duplicate: true, message: 'This product already has five photos. Remove an old photo before adding another.' });
      }
    }

    const images = imageInputs.map(function(image) {
      const url = String(image.url || '');
      if (!/^\/assets\/images\/products\/uploads\/[a-f0-9-]{36}\.jpg$/.test(url)) throw new Error('Upload each photo to the site before saving the product.');
      return { url: url, label: cleanProductImageLabel_(image.label) };
    });

    const isPending = recommendCategory;
    if (existingIndex > 0) {
      const existing = rows[existingIndex];
      const mergedImages = parseProductImages_(existing[6]).concat(images);
      if (details) existing[3] = details;
      existing[6] = JSON.stringify(mergedImages);
      sheet.getRange(existingIndex + 1, 4, 1, 4).setValues([[existing[3], existing[4], existing[5], existing[6]]]);
      return feedbackJson_({ success: true, updated: true, product: { id: String(existing[0]), name: String(existing[2]) } });
    }
    const categoryValue = isPending ? '' : category;
    const groupValue = isPending ? '' : (requestedGroup || defaultProductGroup_(category));
    const productId = Utilities.getUuid();
    sheet.appendRow([productId, new Date(), name, details, categoryValue, groupValue, JSON.stringify(images), isPending ? 'pending' : 'published']);
    return feedbackJson_({ success: true, pending: isPending, product: { id: productId, name: name } });
  } catch (error) {
    console.error(error);
    return feedbackJson_({ success: false, message: error && error.message ? error.message : 'Unable to save this product.' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function reviewProducts_(params) {
  if (!validateDashboardSession_(params.token)) return unauthorizedProduct_();
  try {
    const sheet = getProductSheet_();
    const rows = sheet.getDataRange().getValues();
    const pending = rows.slice(1).filter(function(row) { return String(row[7] || '') === 'pending'; }).map(function(row) {
      return { id: String(row[0]), name: String(row[2]), details: String(row[3] || ''), images: parseProductImages_(row[6]) };
    });
    return feedbackJson_({ success: true, products: pending });
  } catch (error) {
    console.error(error);
    return feedbackJson_({ success: false, message: 'Unable to load category recommendations.' });
  }
}

function manageProducts_(params) {
  if (!validateDashboardSession_(params.token)) return unauthorizedProduct_();
  try {
    const sheet = getProductSheet_();
    const products = sheet.getDataRange().getValues().slice(1).filter(function(row) {
      return ['published', 'pending'].indexOf(String(row[7] || '')) !== -1 && parseProductImages_(row[6]).length > 0;
    }).map(function(row) {
      return {
        id: String(row[0]), name: String(row[2]), details: String(row[3] || ''),
        category: String(row[4] || ''), status: String(row[7]), images: parseProductImages_(row[6])
      };
    });
    return feedbackJson_({ success: true, products: products });
  } catch (error) {
    console.error(error);
    return feedbackJson_({ success: false, message: 'Unable to load uploaded products.' });
  }
}

function removeProductImage_(params) {
  if (!validateDashboardSession_(params.token)) return unauthorizedProduct_();
  const id = String(params.productId || '').trim();
  const url = String(params.imageUrl || '').trim();
  if (!id || !/^\/assets\/images\/products\/uploads\/[a-f0-9-]{36}\.jpg$/.test(url)) {
    return feedbackJson_({ success: false, message: 'Choose a valid uploaded photo.' });
  }
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const sheet = getProductSheet_();
    const rows = sheet.getDataRange().getValues();
    const index = rows.findIndex(function(row, i) { return i > 0 && String(row[0]) === id; });
    if (index < 1) return feedbackJson_({ success: false, message: 'Product not found. Refresh and try again.' });
    const images = parseProductImages_(rows[index][6]);
    const remaining = images.filter(function(image) { return image.url !== url; });
    if (remaining.length === images.length) return feedbackJson_({ success: false, message: 'Photo no longer belongs to this product. Refresh and try again.' });
    const status = remaining.length ? String(rows[index][7]) : 'hidden';
    sheet.getRange(index + 1, 7, 1, 2).setValues([[JSON.stringify(remaining), status]]);
    return feedbackJson_({ success: true, removedUrl: url, hidden: status === 'hidden', remaining: remaining.length });
  } catch (error) {
    console.error(error);
    return feedbackJson_({ success: false, message: 'Unable to remove this photo. Please retry.' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function approveProduct_(params) {
  if (!validateDashboardSession_(params.token)) return unauthorizedProduct_();
  const category = String(params.category || '').trim();
  const id = String(params.productId || '').trim();
  if (PRODUCT_CATEGORIES.indexOf(category) === -1 || !id) return feedbackJson_({ success: false, message: 'Choose a valid category.' });
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const sheet = getProductSheet_();
    const rows = sheet.getDataRange().getValues();
    const index = rows.findIndex(function(row, i) { return i > 0 && String(row[0]) === id && String(row[7]) === 'pending'; });
    if (index < 1) return feedbackJson_({ success: false, message: 'This recommendation is no longer waiting for review.' });
    sheet.getRange(index + 1, 5, 1, 4).setValues([[category, defaultProductGroup_(category), rows[index][6], 'published']]);
    return feedbackJson_({ success: true });
  } catch (error) {
    console.error(error);
    return feedbackJson_({ success: false, message: 'Unable to publish this product.' });
  } finally {
    if (lock.hasLock()) lock.releaseLock();
  }
}

function publishedProducts_() {
  try {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PRODUCT_SHEET_NAME);
    if (!sheet || sheet.getLastRow() < 2) return feedbackJson_({ success: true, products: [] });
    const products = sheet.getDataRange().getValues().slice(1).filter(function(row) {
      return String(row[7] || '') === 'published' && PRODUCT_CATEGORIES.indexOf(String(row[4] || '')) !== -1;
    }).map(function(row) {
      return { name: String(row[2]), details: String(row[3] || ''), category: String(row[4]), group: String(row[5]), images: parseProductImages_(row[6]) };
    });
    return feedbackJson_({ success: true, products: products });
  } catch (error) {
    console.error(error);
    return feedbackJson_({ success: true, products: [] });
  }
}

function getProductSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(PRODUCT_SHEET_NAME);
  if (!sheet) sheet = spreadsheet.insertSheet(PRODUCT_SHEET_NAME);
  if (sheet.getLastRow() === 0) sheet.getRange(1, 1, 1, PRODUCT_HEADERS.length).setValues([PRODUCT_HEADERS]);
  return sheet;
}

function parseProductImages_(value) {
  try {
    const images = JSON.parse(String(value || '[]'));
    return Array.isArray(images) ? images.filter(function(image) { return image && /^\/assets\/images\/products\/uploads\/[a-f0-9-]{36}\.jpg$/.test(String(image.url || '')); }) : [];
  } catch (error) { return []; }
}

function cleanProductImageLabel_(value) {
  const allowed = ['Front', 'Back', 'Side', 'Ingredients', 'Other'];
  const label = String(value || 'Front').trim();
  return allowed.indexOf(label) === -1 ? 'Other' : label;
}

function defaultProductGroup_(category) {
  return { Cosmetics: 'Skincare (Face & Body)', Sundries: 'General Health & Miscellaneous', Diagnostics: 'All Diagnostics', 'Medical Devices': 'All Medical Devices' }[category] || '';
}

function normalizeProductName_(value) {
  return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function unauthorizedProduct_() {
  return feedbackJson_({ success: false, unauthorized: true, message: 'Please sign in again.' });
}

function saveFeedback_(params) {
  try {
    const rating = Number(params.rating);
    const feedbackType = String(params.feedbackType || '').trim();
    const branch = String(params.branch || '').trim();
    const comment = String(params.comment || '').trim().slice(0, 500);
    const source = String(params.source || 'Website').trim().slice(0, 80) || 'Website';

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error('Invalid rating');
    }
    if (FEEDBACK_TYPES.indexOf(feedbackType) === -1) {
      throw new Error('Invalid feedback type');
    }
    if (FEEDBACK_BRANCHES.indexOf(branch) === -1) {
      throw new Error('Invalid branch');
    }

    const sheet = getFeedbackSheet_();
    sheet.appendRow([
      new Date(),
      rating,
      feedbackType,
      branch,
      comment,
      source
    ]);

    return feedbackJson_({ success: true });
  } catch (error) {
    console.error(error);
    return feedbackJson_({
      success: false,
      message: 'Unable to save feedback.'
    });
  }
}

function dashboardLogin_(params) {
  const password = String(params.password || '');
  const clientKey = cleanDashboardClientKey_(params.clientKey);
  const cache = CacheService.getScriptCache();
  const failedKey = DASHBOARD_FAILED_PREFIX + clientKey;
  const failed = readDashboardFailure_(cache, failedKey);
  const now = Date.now();

  if (failed.cooldownUntil && failed.cooldownUntil > now) {
    return feedbackJson_({
      success: false,
      message: 'Incorrect password.'
    });
  }

  const configuredPassword = PropertiesService
    .getScriptProperties()
    .getProperty('DASHBOARD_PASSWORD');

  if (!configuredPassword || password !== configuredPassword) {
    const nextCount = failed.count + 1;
    const next = {
      count: nextCount,
      cooldownUntil: nextCount >= DASHBOARD_FAILED_LIMIT
        ? now + DASHBOARD_COOLDOWN_SECONDS * 1000
        : 0
    };
    cache.put(
      failedKey,
      JSON.stringify(next),
      next.cooldownUntil
        ? DASHBOARD_COOLDOWN_SECONDS
        : DASHBOARD_COOLDOWN_SECONDS
    );

    return feedbackJson_({
      success: false,
      message: 'Incorrect password.'
    });
  }

  cache.remove(failedKey);

  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  PropertiesService.getScriptProperties().setProperty(
    DASHBOARD_SESSION_PREFIX + token,
    JSON.stringify({ createdAt: now })
  );

  return feedbackJson_({
    success: true,
    token: token
  });
}

function dashboardData_(params) {
  if (!validateDashboardSession_(params.token)) {
    return feedbackJson_({
      success: false,
      unauthorized: true,
      message: 'Please sign in again.'
    });
  }

  try {
    return feedbackJson_(Object.assign({
      success: true
    }, buildDashboardData_()));
  } catch (error) {
    console.error(error);
    return feedbackJson_({
      success: false,
      message: 'Unable to load feedback.'
    });
  }
}

function dashboardLogout_(params) {
  const token = String(params.token || '').trim();
  if (token) {
    CacheService.getScriptCache().remove(DASHBOARD_SESSION_PREFIX + token);
    PropertiesService.getScriptProperties().deleteProperty(DASHBOARD_SESSION_PREFIX + token);
  }
  return feedbackJson_({ success: true });
}

function validateDashboardSession_(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return false;

  let stored = PropertiesService.getScriptProperties().getProperty(DASHBOARD_SESSION_PREFIX + cleanToken);
  if (!stored) {
    // Keep already-issued one-hour sessions valid across the persistent-session rollout.
    stored = CacheService.getScriptCache().get(DASHBOARD_SESSION_PREFIX + cleanToken);
    if (stored) {
      try {
        const prior = JSON.parse(stored);
        if (Number(prior.expiresAt) > Date.now()) {
          PropertiesService.getScriptProperties().setProperty(DASHBOARD_SESSION_PREFIX + cleanToken, JSON.stringify({ createdAt: Date.now() }));
        } else return false;
      } catch (error) { return false; }
    }
  }
  if (!stored) return false;

  try {
    JSON.parse(stored);
    return true;
  } catch (error) {
    return false;
  }
}

function readDashboardFailure_(cache, key) {
  try {
    const parsed = JSON.parse(cache.get(key) || '{}');
    return {
      count: Number(parsed.count) || 0,
      cooldownUntil: Number(parsed.cooldownUntil) || 0
    };
  } catch (error) {
    return { count: 0, cooldownUntil: 0 };
  }
}

function cleanDashboardClientKey_(value) {
  const cleaned = String(value || 'unknown')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 80);
  return cleaned || 'unknown';
}

function buildDashboardData_() {
  const sheet = getFeedbackSheet_();
  const values = sheet.getDataRange().getValues();
  const headers = values.length ? values[0].map(function(header) {
    return String(header || '').trim().toLowerCase();
  }) : [];
  const index = function(name, fallback) {
    const found = headers.indexOf(name.toLowerCase());
    return found === -1 ? fallback : found;
  };

  const timestampIndex = index('timestamp', 0);
  const ratingIndex = index('rating', 1);
  const typeIndex = index('feedback type', 2);
  const branchIndex = index('branch', 3);
  const commentIndex = index('comment', 4);
  const sourceIndex = index('source', 5);
  const records = [];

  values.slice(1).forEach(function(row) {
    const rating = Number(row[ratingIndex]);
    const feedbackType = String(row[typeIndex] || '').trim();
    const branch = String(row[branchIndex] || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return;
    if (FEEDBACK_TYPES.indexOf(feedbackType) === -1) return;
    if (FEEDBACK_BRANCHES.indexOf(branch) === -1) return;

    const timestamp = row[timestampIndex];
    records.push({
      sortTime: timestamp instanceof Date ? timestamp.getTime() : 0,
      timestamp: formatDashboardTimestamp_(timestamp),
      rating: rating,
      feedbackType: feedbackType,
      branch: branch,
      comment: String(row[commentIndex] || '').slice(0, 500),
      source: String(row[sourceIndex] || '').trim().slice(0, 80)
    });
  });

  records.sort(function(a, b) {
    return b.sortTime - a.sortTime;
  });

  const ratings = { '5 stars': 0, '4 stars': 0, '3 stars': 0, '2 stars': 0, '1 star': 0 };
  const types = {};
  const branches = {};
  FEEDBACK_TYPES.forEach(function(type) { types[type] = 0; });
  FEEDBACK_BRANCHES.forEach(function(branch) {
    branches[branch] = { count: 0, ratingTotal: 0, averageRating: 0 };
  });

  let ratingTotal = 0;
  records.forEach(function(record) {
    ratings[record.rating + (record.rating === 1 ? ' star' : ' stars')]++;
    types[record.feedbackType]++;
    ratingTotal += record.rating;
    branches[record.branch].count++;
    branches[record.branch].ratingTotal += record.rating;
  });

  FEEDBACK_BRANCHES.forEach(function(branch) {
    const item = branches[branch];
    item.averageRating = item.count
      ? Math.round(item.ratingTotal / item.count * 10) / 10
      : 0;
    delete item.ratingTotal;
  });

  const recent = records.slice(0, 250).map(function(record) {
    return {
      timestamp: record.timestamp,
      rating: record.rating,
      feedbackType: record.feedbackType,
      branch: record.branch,
      comment: record.comment,
      source: record.source
    };
  });

  return {
    summary: {
      total: records.length,
      averageRating: records.length
        ? Math.round(ratingTotal / records.length * 10) / 10
        : 0,
      fiveStar: records.filter(function(record) {
        return record.rating === 5;
      }).length,
      lowRatings: records.filter(function(record) {
        return record.rating === 1 || record.rating === 2;
      }).length
    },
    ratings: ratings,
    types: types,
    branches: branches,
    feedback: recent
  };
}

function formatDashboardTimestamp_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(
      value,
      Session.getScriptTimeZone() || 'Africa/Kampala',
      'dd MMM yyyy, HH:mm'
    );
  }
  return String(value || '');
}

function getFeedbackSheet_() {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(FEEDBACK_SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(FEEDBACK_SHEET_NAME);
  }

  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, FEEDBACK_HEADERS.length).setValues([FEEDBACK_HEADERS]);
  }

  return sheet;
}

function feedbackJson_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
