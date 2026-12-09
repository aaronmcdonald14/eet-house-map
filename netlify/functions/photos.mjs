// EET House – shared reference photos, stored in Netlify Blobs.
//   Main photo per code:   store "eet-photos",       key "<key>"        (unchanged since launch)
//   Extra photos per code: store "eet-photos-extra", key "<key>/<id>"
//
//   GET    /api/photos                    -> { photos: { "<key>": { v } }, extra: { "<key>": [ { id, v } ] } }
//   GET    /api/photo?code=F1-02[&n=id]   -> the image (main, or an extra)
//   POST   /api/photo?code=F1-02          -> upload / replace the main photo
//   POST   /api/photo?code=F1-02&add=1    -> add another photo (becomes the main one if there is none)
//   POST   /api/photo?code=F1-02&n=id     -> replace an extra photo
//   DELETE /api/photo?code=F1-02[&n=id]   -> remove (removing the main photo promotes the oldest extra)
// Optional: set UPLOAD_PASSWORD in Netlify env vars to require a password for changes.
import { getStore } from '@netlify/blobs';

const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX = 8 * 1024 * 1024;
const MAX_EXTRA = 24;
const KEY_RE = /^F[0-2]-[A-Za-z0-9_]{1,12}$/;
const ID_RE = /^[a-z0-9]{6,24}$/;
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
});
const keyOf = code => String(code || '').replace(/[^A-Za-z0-9_-]/g, '_');
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const imgResponse = r => new Response(r.data, { headers: {
  'content-type': TYPES.includes(r.metadata?.type) ? r.metadata.type : 'image/jpeg',
  'cache-control': 'public, max-age=31536000, immutable',
  'content-security-policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'"
} });

export default async (req) => {
  const url = new URL(req.url);
  const store = getStore({ name: 'eet-photos', consistency: 'strong' });
  const extraStore = getStore({ name: 'eet-photos-extra', consistency: 'strong' });

  if (url.pathname.endsWith('/photos')) {
    if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
    const [{ blobs }, ex] = await Promise.all([store.list(), extraStore.list()]);
    const photos = {}, extra = {};
    for (const b of blobs) if (KEY_RE.test(b.key)) photos[b.key] = { v: b.etag };
    for (const b of ex.blobs) {
      const [k, id] = b.key.split('/');
      if (KEY_RE.test(k) && ID_RE.test(id || '')) (extra[k] ||= []).push({ id, v: b.etag });
    }
    for (const k in extra) extra[k].sort((a, b) => a.id < b.id ? -1 : 1);
    return json({ photos, extra });
  }

  const key = keyOf(url.searchParams.get('code'));
  if (!KEY_RE.test(key)) return json({ error: 'Unknown artwork code' }, 400);
  const n = url.searchParams.get('n');
  if (n !== null && !ID_RE.test(n)) return json({ error: 'Unknown photo' }, 400);

  if (req.method === 'GET') {
    const r = n ? await extraStore.getWithMetadata(`${key}/${n}`, { type: 'arrayBuffer' })
                : await store.getWithMetadata(key, { type: 'arrayBuffer' });
    if (!r) return new Response('Not found', { status: 404 });
    return imgResponse(r);
  }

  const pw = process.env.UPLOAD_PASSWORD;
  if (pw && req.headers.get('x-upload-password') !== pw) return json({ error: 'Wrong password' }, 401);

  if (req.method === 'POST') {
    const type = (req.headers.get('content-type') || '').split(';')[0].trim();
    if (!TYPES.includes(type)) return json({ error: 'Use a JPG, PNG, WebP or GIF image' }, 415);
    const buf = await req.arrayBuffer();
    if (!buf.byteLength) return json({ error: 'Empty file' }, 400);
    if (buf.byteLength > MAX) return json({ error: 'Image too large (8 MB max)' }, 413);
    const meta = { metadata: { type, updated: Date.now() } };
    if (n) {                                   // replace an existing extra
      await extraStore.set(`${key}/${n}`, buf, meta);
      return json({ ok: true, id: n });
    }
    if (url.searchParams.get('add')) {
      const hasMain = !!(await store.getMetadata(key));
      if (hasMain) {
        const { blobs } = await extraStore.list({ prefix: key + '/' });
        if (blobs.length >= MAX_EXTRA) return json({ error: `Up to ${MAX_EXTRA + 1} photos per artwork` }, 400);
        const id = newId();
        await extraStore.set(`${key}/${id}`, buf, meta);
        return json({ ok: true, id });
      }
    }
    await store.set(key, buf, meta);
    return json({ ok: true, id: null });
  }

  if (req.method === 'DELETE') {
    if (n) { await extraStore.delete(`${key}/${n}`); return json({ ok: true }); }
    const { blobs } = await extraStore.list({ prefix: key + '/' });
    const first = blobs.map(b => b.key).filter(k => ID_RE.test(k.split('/')[1] || '')).sort()[0];
    if (first) {                               // promote the oldest extra to main
      const r = await extraStore.getWithMetadata(first, { type: 'arrayBuffer' });
      if (r) { await store.set(key, r.data, { metadata: r.metadata || { type: 'image/jpeg' } }); await extraStore.delete(first); return json({ ok: true }); }
    }
    await store.delete(key);
    return json({ ok: true });
  }

  return json({ error: 'Method not allowed' }, 405);
};

export const config = { path: ['/api/photos', '/api/photo'] };
