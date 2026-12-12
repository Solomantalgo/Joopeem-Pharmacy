const SCRIPT = 'https://script.google.com/macros/s/AKfycbwt77YE3EHukWLKugkTHCh4Qty5oKSKxKv9o7F3OMEBpLqwmnYJPJd52BCxr4xqyXDl8g/exec';
const REPO = 'Solomantalgo/Joopeem-Pharmacy';
const IMAGE_PATH = /^\/assets\/images\/products\/uploads\/[a-f0-9-]{36}\.jpg$/;

async function github(path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Joopeem-Product-Admin',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (response.status === 404 && method === 'GET') return null;
  if (!response.ok) throw new Error(`Repository photo removal failed (${response.status}).`);
  return response.json();
}

async function removeFile(path) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const file = await github(`contents/${path}?ref=main`);
    if (!file) return true;
    try {
      await github(`contents/${path}`, 'DELETE', {
        message: `Remove Jopeem product photo ${path.split('/').at(-1)}`,
        sha: file.sha,
        branch: 'main'
      });
      return true;
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'POST') return response.status(405).json({ success: false, message: 'Method not allowed.' });
  if (!process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN) return response.status(503).json({ success: false, message: 'Photo removal is not configured.' });
  try {
    const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body || {};
    const token = String(body.token || '');
    const productId = String(body.productId || '');
    const imageUrl = String(body.imageUrl || '');
    if (token.length < 20 || !productId || !IMAGE_PATH.test(imageUrl)) return response.status(400).json({ success: false, message: 'Choose a valid uploaded photo.' });
    const scriptResponse = await fetch(SCRIPT, {
      method: 'POST',
      body: new URLSearchParams({ action: 'removeProductImage', token, productId, imageUrl }),
      redirect: 'follow',
      signal: AbortSignal.timeout(20000)
    });
    if (!scriptResponse.ok) throw new Error('The product record could not be updated. Try again.');
    const result = await scriptResponse.json();
    if (result.unauthorized) return response.status(401).json(result);
    if (!result.success || result.removedUrl !== imageUrl) return response.status(400).json({ success: false, message: result.message || 'The photo could not be removed.' });
    try {
      await removeFile(imageUrl.slice(1));
      return response.status(200).json({ success: true, hidden: result.hidden, remaining: result.remaining, assetRemoved: true });
    } catch (_) {
      return response.status(200).json({ success: true, hidden: result.hidden, remaining: result.remaining, assetRemoved: false, message: 'Photo removed from the catalogue. Repository cleanup needs staff follow-up.' });
    }
  } catch (error) {
    return response.status(502).json({ success: false, message: error.message || 'Photo removal failed. Please retry.' });
  }
}
