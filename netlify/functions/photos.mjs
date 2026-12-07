// EET House – shared reference photos, stored in Netlify Blobs.
//   GET    /api/photos              -> { photos: { "<key>": { v: "<etag>" } } }
//   GET    /api/photo?code=F1-02    -> the image
//   POST   /api/photo?code=F1-02    -> upload / replace (body = image bytes)
//   DELETE /api/photo?code=F1-02    -> remove
// Optional: set UPLOAD_PASSWORD in Netlify env vars to require a password for upload/remove.
import { getStore } from '@netlify/blobs';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX = 8 * 1024 * 1024;
const KEY_RE = /^F[0-2]-[A-Za-z0-9_]{1,12}$/;
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
});
const keyOf = code => String(code || '').replace(/[^A-Za-z0-9_-]/g, '_');

export default async (req) => {
  const url = new URL(req.url);
  const store = getStore({ name: 'eet-photos', consistency: 'strong' });

  if (url.pathname.endsWith('/photos')) {
    if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
    const { blobs } = await store.list();
    const photos = {};
    for (const b of blobs) if (KEY_RE.test(b.key)) photos[b.key] = { v: b.etag };
    return json({ photos });
  }

  const key = keyOf(url.searchParams.get('code'));
  if (!KEY_RE.test(key)) return json({ error: 'Unknown artwork code' }, 400);

  if (req.method === 'GET') {
    const r = await store.getWithMetadata(key, { type: 'arrayBuffer' });
    if (!r) return new Response('Not found', { status: 404 });
    const type = TYPES.includes(r.metadata?.type) ? r.metadata.type : 'image/jpeg';
    return new Response(r.data, { headers: {
      'content-type': type, 'cache-control': 'public, max-age=31536000, immutable',
      'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"
    } });
  }

  const pw = process.env.UPLOAD_PASSWORD;
  if (pw && req.headers.get('x-upload-password') !== pw) return json({ error: 'Wrong password' }, 401);

  if (req.method === 'POST') {
    const type = (req.headers.get('content-type') || '').split(';')[0].trim();
    if (!TYPES.includes(type)) return json({ error: 'Use a JPG, PNG, WebP or GIF image' }, 415);
    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ error: 'Empty file' }, 400);
    if (buf.byteLength > MAX) return json({ error: 'Image too large (8 MB max)' }, 413);
    await store.set(key, buf, { metadata: { type, updated: Date.now() } });
    return json({ ok: true });
  }

  if (req.method === 'DELETE') {
    await store.delete(key);
    return json({ ok: true });
  }

  return json({ error: 'Method not allowed' }, 405);
};

export const config = { path: ['/api/photos', '/api/photo'] };
