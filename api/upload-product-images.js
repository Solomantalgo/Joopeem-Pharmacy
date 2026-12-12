import { randomUUID } from 'node:crypto';

const SESSION_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwt77YE3EHukWLKugkTHCh4Qty5oKSKxKv9o7F3OMEBpLqwmnYJPJd52BCxr4xqyXDl8g/exec';
const REPOSITORY = 'Solomantalgo/Joopeem-Pharmacy';
const BRANCH = 'main';
const MAX_PHOTOS = 5;
const MAX_BYTES = 560000;
const LABELS = new Set(['Front', 'Back', 'Side', 'Ingredients', 'Other']);
const json = (body, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

async function github(path, method = 'GET', body) {
  const response = await fetch(`https://api.github.com/repos/${REPOSITORY}/${path}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Joopeem-Product-Upload',
      'X-GitHub-Api-Version': '2022-11-28'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!response.ok) {
    let detail = '';
    try { detail = String((await response.json()).message || ''); } catch (_) { /* Keep the upstream response private. */ }
    throw new Error(`GitHub could not save the product photo (${response.status})${detail ? `: ${detail}` : ''}. Check the token's repository Contents write access and branch rules.`);
  }
  return response.json();
}

async function validSession(token) {
  const response = await fetch(SESSION_ENDPOINT, {
    method: 'POST',
    body: new URLSearchParams({ action: 'validateSession', token }),
    redirect: 'follow',
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true;
}

function validateImages(images) {
  if (!Array.isArray(images) || !images.length || images.length > MAX_PHOTOS) throw new Error('Choose between one and five photos.');
  return images.map((image) => {
    if (!image || typeof image.data !== 'string' || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image.data)) throw new Error('Use valid JPEG photos.');
    const bytes = Buffer.from(image.data.slice('data:image/jpeg;base64,'.length), 'base64');
    if (!bytes.length || bytes.length > MAX_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) throw new Error('A photo is invalid or too large.');
    return { content: bytes.toString('base64'), label: LABELS.has(image.label) ? image.label : 'Other' };
  });
}

async function commitImages(images) {
  const uploaded = [];
  for (let index = 0; index < images.length; index += 1) {
    const path = `assets/images/products/uploads/${randomUUID()}.jpg`;
    const blob = await github('git/blobs', 'POST', { content: images[index].content, encoding: 'base64' });
    uploaded.push({ path, sha: blob.sha, label: images[index].label });
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const ref = await github(`git/ref/heads/${BRANCH}`);
    const parent = ref.object.sha;
    const previous = await github(`git/commits/${parent}`);
    const tree = await github('git/trees', 'POST', {
      base_tree: previous.tree.sha,
      tree: uploaded.map((file) => ({ path: file.path, mode: '100644', type: 'blob', sha: file.sha }))
    });
    const commit = await github('git/commits', 'POST', {
      message: `Add Jopeem product photos (${uploaded.length})`,
      tree: tree.sha,
      parents: [parent]
    });
    try {
      await github(`git/refs/heads/${BRANCH}`, 'PATCH', { sha: commit.sha, force: false });
      return uploaded.map((file) => ({ url: `/${file.path}`, label: file.label }));
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

export default async function handler(request, response) {
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'OPTIONS') return response.status(204).end();
  if (request.method !== 'POST') return response.status(405).json({ success: false, message: 'Method not allowed. Send a POST request.' });
  if (!process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN) return response.status(503).json({ success: false, message: 'Product photo publishing is not configured yet.' });
  try {
    let payload = request.body && typeof request.body === 'object' ? request.body : null;
    if (!payload && typeof request.body === 'string') payload = JSON.parse(request.body);
    if (!payload && typeof request.json === 'function') payload = await request.json();
    if (!payload && typeof request[Symbol.asyncIterator] === 'function') {
      let raw = '';
      for await (const chunk of request) raw += chunk;
      payload = raw ? JSON.parse(raw) : {};
    }
    if (!payload || typeof payload !== 'object') payload = {};
    if (!payload || typeof payload.token !== 'string' || payload.token.length < 20 || !(await validSession(payload.token))) {
      return response.status(401).json({ success: false, unauthorized: true, message: 'Your staff session expired. Sign in again.' });
    }
    const images = validateImages(payload.images);
    const uploaded = await commitImages(images);
    return response.status(200).json({ success: true, images: uploaded });
  } catch (error) {
    return response.status(400).json({ success: false, message: error.message || 'Photos could not be saved. Please retry.' });
  }
}
