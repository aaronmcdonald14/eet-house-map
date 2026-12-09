// One-off: fills EMPTY photo slots with the photos matched from the hand-drawn sketches.
// Never overwrites a photo that is already there. Safe to run more than once.
//   GET  /api/seed-photos  -> page showing what would be added
//   POST /api/seed-photos  -> adds them
import { getStore } from '@netlify/blobs';

const MANIFEST = {"F0-01": {"code": "F0-01", "source": "EET_ground_floor_001.jpg"}, "F0-02": {"code": "F0-02", "source": "EET_ground_floor_002.jpg"}, "F0-04": {"code": "F0-04", "source": "EET_ground_floor_003.jpg"}, "F0-05": {"code": "F0-05", "source": "EET_ground_floor_004.jpg"}, "F0-06": {"code": "F0-06", "source": "EET_ground_floor_005.jpg"}, "F0-07": {"code": "F0-07", "source": "EET_ground_floor_006.jpg"}, "F0-09": {"code": "F0-09", "source": "EET_ground_floor_007.jpg"}, "F1-06": {"code": "F1-06", "source": "EET_first_floor_001.jpg"}, "F1-P01": {"code": "F1-P01", "source": "EET_first_floor_002.jpg"}, "F1-09": {"code": "F1-09", "source": "EET_first_floor_003.jpg"}, "F1-13": {"code": "F1-13", "source": "EET_first_floor_004.jpg"}, "F1-10": {"code": "F1-10", "source": "EET_first_floor_005.jpg"}, "F1-01": {"code": "F1-01", "source": "EET_first_floor_006.jpg"}, "F1-02": {"code": "F1-02", "source": "EET_first_floor_007.jpg"}, "F1-15": {"code": "F1-15", "source": "EET_first_floor_008.jpg"}, "F1-22": {"code": "F1-22", "source": "EET_first_floor_009.jpg"}, "F1-30": {"code": "F1-30", "source": "EET_first_floor_010.jpg"}, "F1-21": {"code": "F1-21", "source": "EET_first_floor_011.jpg"}, "F1-26": {"code": "F1-26", "source": "EET_first_floor_012.jpg"}, "F1-19": {"code": "F1-19", "source": "EET_first_floor_013.jpg"}, "F1-24": {"code": "F1-24", "source": "EET_first_floor_014.jpg"}, "F1-28": {"code": "F1-28", "source": "EET_first_floor_015.jpg"}, "F1-37": {"code": "F1-37", "source": "EET_first_floor_additional_area_001.jpg"}, "F1-38": {"code": "F1-38", "source": "EET_first_floor_additional_area_002.jpg"}, "F1-39": {"code": "F1-39", "source": "EET_first_floor_additional_area_003.jpg"}, "F1-35": {"code": "F1-35", "source": "EET_first_floor_additional_area_004.jpg"}, "F1-34": {"code": "F1-34", "source": "EET_first_floor_additional_area_005.jpg"}, "F1-33": {"code": "F1-33", "source": "EET_first_floor_additional_area_007.jpg"}, "F1-32_A": {"code": "F1-32 A", "source": "EET_first_floor_additional_area_008.jpg"}, "F1-32_B": {"code": "F1-32 B", "source": "EET_first_floor_additional_area_010.jpg"}, "F2-01": {"code": "F2-01", "source": "EET_second_floor_001.jpg"}, "F2-02": {"code": "F2-02", "source": "EET_second_floor_002.jpg"}, "F2-24": {"code": "F2-24", "source": "EET_second_floor_003.jpg"}, "F2-21": {"code": "F2-21", "source": "EET_second_floor_004.jpg"}, "F2-23": {"code": "F2-23", "source": "EET_second_floor_004.jpg"}, "F2-03": {"code": "F2-03", "source": "EET_second_floor_005.jpg"}, "F2-04": {"code": "F2-04", "source": "EET_second_floor_006.jpg"}, "F2-07": {"code": "F2-07", "source": "EET_second_floor_007.jpg"}, "F2-09": {"code": "F2-09", "source": "EET_second_floor_007.jpg"}, "F2-11": {"code": "F2-11", "source": "EET_second_floor_008.jpg"}, "F2-12": {"code": "F2-12", "source": "EET_second_floor_009.jpg"}, "F2-15": {"code": "F2-15", "source": "EET_second_floor_010.jpg"}, "F2-13": {"code": "F2-13", "source": "EET_second_floor_010.jpg"}, "F2-06": {"code": "F2-06", "source": "EET_second_floor_011.jpg"}, "F2-22": {"code": "F2-22", "source": "EET_second_floor_012.jpg"}, "F2-17": {"code": "F2-17", "source": "EET_second_floor_013.jpg"}, "F2-19": {"code": "F2-19", "source": "EET_second_floor_014.jpg"}};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const page = (body) => new Response(`<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Add sketch photos</title>
<style>body{font:15px/1.5 -apple-system,system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 16px;color:#1c1c1e}h1{font-size:24px}
table{border-collapse:collapse;width:100%;font-size:14px}td{padding:6px 8px;border-bottom:1px solid #e5e5ea}.ok{color:#1e8a3e;font-weight:600}.skip{color:#8a8a8e}
button{background:#007aff;color:#fff;border:0;border-radius:12px;padding:12px 20px;font:inherit;font-weight:600;cursor:pointer}input{font:inherit;padding:10px;border-radius:10px;border:1px solid #ccc;margin-right:8px}
a{color:#007aff}</style></head><body>${body}<p><a href="/#list">← Back to the map</a></p></body></html>`, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

export default async (req) => {
  const store = getStore({ name: 'eet-photos', consistency: 'strong' });
  const { blobs } = await store.list();
  const have = new Set(blobs.map(b => b.key));
  const keys = Object.keys(MANIFEST);
  const todo = keys.filter(k => !have.has(k));

  if (req.method === 'POST') {
    const pw = process.env.UPLOAD_PASSWORD;
    if (pw) {
      const form = await req.formData().catch(() => null);
      if (!form || form.get('password') !== pw) return page('<h1>Wrong password</h1><p>Go back and try again.</p>');
    }
    const origin = new URL(req.url).origin;
    const rows = [];
    for (const k of keys) {
      if (have.has(k)) { rows.push(`<tr><td>${esc(MANIFEST[k].code)}</td><td class="skip">Already had a photo — left as is</td></tr>`); continue; }
      try {
        const r = await fetch(`${origin}/seed/${encodeURIComponent(k)}.jpg`);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        await store.set(k, await r.arrayBuffer(), { metadata: { type: 'image/jpeg', updated: Date.now(), source: MANIFEST[k].source } });
        rows.push(`<tr><td>${esc(MANIFEST[k].code)}</td><td class="ok">Added (${esc(MANIFEST[k].source)})</td></tr>`);
      } catch (e) { rows.push(`<tr><td>${esc(MANIFEST[k].code)}</td><td>Failed: ${esc(e.message)}</td></tr>`); }
    }
    return page(`<h1>Done</h1><table>${rows.join('')}</table>`);
  }

  const list = keys.map(k => `<tr><td>${esc(MANIFEST[k].code)}</td><td>${have.has(k) ? '<span class="skip">Already has a photo — will be left as is</span>' : '<span class="ok">Will add</span> ' + esc(MANIFEST[k].source)}</td></tr>`).join('');
  return page(`<h1>Add photos from the sketches</h1>
<p>${todo.length} of ${keys.length} artworks have no photo yet and will get the matched photo. Existing photos are never replaced.</p>
${todo.length ? `<form method="post">${process.env.UPLOAD_PASSWORD ? '<input type="password" name="password" placeholder="Upload password" required>' : ''}<button>Add ${todo.length} photos</button></form>` : '<p class="ok">Nothing to add — every slot already has a photo.</p>'}
<table>${list}</table>`);
};

export const config = { path: '/api/seed-photos' };
