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
const DASHBOARD_SESSION_SECONDS = 3600;
const DASHBOARD_FAILED_LIMIT = 5;
const DASHBOARD_COOLDOWN_SECONDS = 300;
const PRODUCT_SHEET_NAME = 'Products';
const PRODUCT_IMAGE_FOLDER_PROPERTY = 'JOPEEM_PRODUCT_IMAGE_FOLDER_ID';
const PRODUCT_CATEGORIES = ['Cosmetics', 'Sundries', 'Diagnostics', 'Medical Devices'];
const PRODUCT_HEADERS = ['Product ID', 'Created At', 'Name', 'Details', 'Category', 'Group', 'Images JSON', 'Status'];
const PRODUCT_IMAGE_LIMIT = 5;
const PRODUCT_IMAGE_BYTES_LIMIT = 1800000;
const PRODUCT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function doPost(e) {
  const params = e && e.parameter ? e.parameter : {};
  const action = String(params.action || '').trim();

  if (action === 'login') {
    return dashboardLogin_(params);
  }
  if (action === 'feedbackData') {
    return dashboardData_(params);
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
    if (JSON.stringify(payload).length > 12500000) throw new Error('The photos are too large. Choose smaller images and try again.');

    lock.waitLock(20000);
    const sheet = getProductSheet_();
    const rows = sheet.getDataRange().getValues();
    const normalizedName = normalizeProductName_(name);
    const existingIndex = rows.findIndex(function(row, index) {
      return index > 0 && normalizeProductName_(row[2]) === normalizedName && String(row[7] || '') !== 'rejected';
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

    const folder = getProductImageFolder_();
    const images = imageInputs.map(function(image, index) {
      const mimeType = String(image.type || '').toLowerCase();
      const base64 = String(image.data || '').replace(/^data:[^;]+;base64,/, '');
      if (PRODUCT_IMAGE_TYPES.indexOf(mimeType) === -1) throw new Error('Use JPEG, PNG, or WebP photos.');
      if (!base64 || base64.length > Math.ceil(PRODUCT_IMAGE_BYTES_LIMIT * 4 / 3)) throw new Error('Each photo must be 1.8 MB or smaller after preparation.');
      const bytes = Utilities.base64Decode(base64);
      if (bytes.length > PRODUCT_IMAGE_BYTES_LIMIT) throw new Error('Each photo must be 1.8 MB or smaller after preparation.');
      if (!isValidProductImage_(bytes, mimeType)) throw new Error('The uploaded photo content does not match its image type. Please select a valid JPEG, PNG, or WebP photo.');
      const label = cleanProductImageLabel_(image.label);
      const extension = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
      const blob = Utilities.newBlob(bytes, mimeType, 'product-' + Date.now() + '-' + (index + 1) + '.' + extension);
      const file = folder.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return { url: 'https://drive.google.com/uc?export=view&id=' + file.getId(), label: label };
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

function getProductImageFolder_() {
  const properties = PropertiesService.getScriptProperties();
  let id = properties.getProperty(PRODUCT_IMAGE_FOLDER_PROPERTY);
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (error) { properties.deleteProperty(PRODUCT_IMAGE_FOLDER_PROPERTY); }
  }
  const folder = DriveApp.createFolder('Jopeem Pharmacy Product Photos');
  properties.setProperty(PRODUCT_IMAGE_FOLDER_PROPERTY, folder.getId());
  return folder;
}

function parseProductImages_(value) {
  try {
    const images = JSON.parse(String(value || '[]'));
    return Array.isArray(images) ? images.filter(function(image) { return image && /^https:\/\/drive\.google\.com\/uc\?export=view&id=[\w-]+$/.test(String(image.url || '')); }) : [];
  } catch (error) { return []; }
}

function cleanProductImageLabel_(value) {
  const allowed = ['Front', 'Back', 'Side', 'Ingredients', 'Other'];
  const label = String(value || 'Front').trim();
  return allowed.indexOf(label) === -1 ? 'Other' : label;
}

function isValidProductImage_(bytes, mimeType) {
  if (mimeType === 'image/jpeg') return bytes.length > 3 && bytes[0] === -1 && bytes[1] === -40 && bytes[bytes.length - 2] === -1 && bytes[bytes.length - 1] === -39;
  if (mimeType === 'image/png') return bytes.length > 8 && bytes[0] === -119 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10;
  if (mimeType === 'image/webp') return bytes.length > 12 && String.fromCharCode.apply(null, bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode.apply(null, bytes.slice(8, 12)) === 'WEBP';
  return false;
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
  cache.put(
    DASHBOARD_SESSION_PREFIX + token,
    JSON.stringify({ expiresAt: now + DASHBOARD_SESSION_SECONDS * 1000 }),
    DASHBOARD_SESSION_SECONDS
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
  }
  return feedbackJson_({ success: true });
}

function validateDashboardSession_(token) {
  const cleanToken = String(token || '').trim();
  if (!cleanToken) return false;

  const stored = CacheService.getScriptCache()
    .get(DASHBOARD_SESSION_PREFIX + cleanToken);
  if (!stored) return false;

  try {
    const session = JSON.parse(stored);
    return Number(session.expiresAt) > Date.now();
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
