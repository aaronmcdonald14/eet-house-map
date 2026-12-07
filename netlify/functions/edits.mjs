// EET House – shared edits to artwork type, wall size, artwork size and approval status, stored in Netlify Blobs.
// Kept in its own store ("eet-edits"), separate from the photo store ("eet-photos").
//   GET  /api/edits              -> { edits: { "<key>": { art?, wall?, size?, updated } } }
//   POST /api/edits?code=F1-02   -> body { field: "art"|"wall"|"size"|"status", value: "..." | null }  (status: "approved" or null)  (null = reset)
// Uses the same optional UPLOAD_PASSWORD as photos.
import { getStore } from '@netlify/blobs';

const FIELDS = ['art', 'wall', 'size', 'status'];
const KEY_RE = /^F[0-2]-[A-Za-z0-9_]{1,12}$/;
const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
});
const keyOf = code => String(code || '').replace(/[^A-Za-z0-9_-]/g, '_');

export default async (req) => {
  const url = new URL(req.url);
  const store = getStore({ name: 'eet-edits', consistency: 'strong' });

  if (req.method === 'GET') {
    const { blobs } = await store.list();
    const edits = {};
    await Promise.all(blobs.filter(b => KEY_RE.test(b.key)).map(async b => {
      const v = await store.get(b.key, { type: 'json' });
      if (v && typeof v === 'object') edits[b.key] = v;
    }));
    return json({ edits });
  }

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const pw = process.env.UPLOAD_PASSWORD;
  if (pw && req.headers.get('x-upload-password') !== pw) return json({ error: 'Wrong password' }, 401);

  const key = keyOf(url.searchParams.get('code'));
  if (!KEY_RE.test(key)) return json({ error: 'Unknown artwork code' }, 400);
  let body; try { body = await req.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const { field } = body || {};
  let { value } = body || {};
  if (!FIELDS.includes(field)) return json({ error: 'Unknown field' }, 400);
  if (field === 'status' && value !== null && value !== 'approved') return json({ error: 'Bad status' }, 400);
  if (value !== null) {
    value = String(value ?? '').replace(/\s+/g, ' ').trim();
    if (!value) return json({ error: 'Value can’t be empty' }, 400);
    if (value.length > (field === 'art' ? 12 : 40)) return json({ error: 'Too long' }, 400);
  }
  const cur = (await store.get(key, { type: 'json' })) || {};
  if (value === null) delete cur[field]; else cur[field] = value;
  const left = FIELDS.filter(f => f in cur);
  if (!left.length) await store.delete(key);
  else { cur.updated = Date.now(); await store.setJSON(key, cur); }
  return json({ ok: true, edit: left.length ? cur : null });
};

export const config = { path: '/api/edits' };
