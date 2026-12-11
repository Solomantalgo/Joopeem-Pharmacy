import assert from 'node:assert/strict';
import handler from '../api/upload-product-images.js';

const request = (body) => new Request('https://jopeempharmacy.com/api/upload-product-images', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
});

delete process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN;
let response = await handler.fetch(request({ token: 'long-test-session-token' }));
assert.equal(response.status, 503);

process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN = 'test-only';
let calls = [];
globalThis.fetch = async (url, options = {}) => {
  calls.push({ url: String(url), method: options.method || 'GET', body: options.body });
  if (String(url).includes('script.google.com')) return Response.json({ success: true });
  if (String(url).endsWith('/git/blobs')) return Response.json({ sha: 'blob-sha' });
  if (String(url).endsWith('/git/ref/heads/main')) return Response.json({ object: { sha: 'parent-sha' } });
  if (String(url).endsWith('/git/commits/parent-sha')) return Response.json({ tree: { sha: 'previous-tree-sha' } });
  if (String(url).endsWith('/git/trees')) return Response.json({ sha: 'new-tree-sha' });
  if (String(url).endsWith('/git/commits')) return Response.json({ sha: 'new-commit-sha' });
  if (String(url).endsWith('/git/refs/heads/main')) return Response.json({ object: { sha: 'new-commit-sha' } });
  throw new Error('Unexpected API request: ' + url);
};

const photo = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xd9]).toString('base64');
response = await handler.fetch(request({ token: 'long-test-session-token', images: [{ label: 'Front', data: photo }] }));
assert.equal(response.status, 200);
const result = await response.json();
assert.equal(result.success, true);
assert.match(result.images[0].url, /^\/assets\/images\/products\/uploads\/[a-f0-9-]{36}\.jpg$/);
assert.equal(calls.filter((call) => call.url.endsWith('/git/blobs')).length, 1);
assert.equal(calls.filter((call) => call.url.endsWith('/git/refs/heads/main') && call.method === 'PATCH').length, 1);

calls = [];
response = await handler.fetch(request({ token: 'long-test-session-token', images: [{ label: 'Front', data: 'bad' }] }));
assert.equal(response.status, 400);
assert.equal(calls.filter((call) => call.url.includes('api.github.com')).length, 0);
console.log('upload API checks passed');
