import assert from 'node:assert/strict';
import handler from '../api/remove-product-image.js';

const photo = '/assets/images/products/uploads/11111111-1111-1111-1111-111111111111.jpg';
const calls = [];
process.env.JOOPEEM_GITHUB_CONTENTS_TOKEN = 'test-only-token';
globalThis.fetch = async (url, options = {}) => {
  calls.push({ url: String(url), method: options.method || 'GET' });
  if (String(url).startsWith('https://script.google.com/')) return Response.json({ success: true, removedUrl: photo, hidden: true, remaining: 0 });
  if (String(url).includes('/contents/') && options.method === 'DELETE') return Response.json({ commit: { sha: 'new-sha' } });
  if (String(url).includes('/contents/')) return Response.json({ sha: 'file-sha' });
  throw new Error(`Unexpected request: ${url}`);
};
function response() {
  return { code: 200, body: null, setHeader() {}, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}
const good = response();
await handler({ method: 'POST', body: { token: 'a'.repeat(24), productId: 'product-1', imageUrl: photo } }, good);
assert.equal(good.code, 200);
assert.equal(good.body.assetRemoved, true);
assert.deepEqual(calls.map(call => call.method), ['POST', 'GET', 'DELETE']);
const bad = response();
await handler({ method: 'POST', body: { token: 'a'.repeat(24), productId: 'product-1', imageUrl: '/plan/gallery/entrance.jpg' } }, bad);
assert.equal(bad.code, 400);
assert.equal(calls.length, 3);
console.log('Photo removal API: authorized sequence and path restriction passed');
