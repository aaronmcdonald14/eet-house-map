# EET House – Wall Graphics Map

Interactive floor plans for the EET House wall graphics. Hover a room for its artwork codes, click for full details, and upload a reference photo per code. Photos are stored in Netlify Blobs and shared with everyone who opens the site.

- `public/index.html` – the whole site (map data is embedded)
- `netlify/functions/photos.mjs` – photo API (`/api/photos`, `/api/photo?code=…`)

Optional: set an `UPLOAD_PASSWORD` environment variable in Netlify to require a password before anyone can upload or remove photos.

## Keeping uploaded data safe — do not change

- Main photos live in the Netlify Blobs store **`eet-photos`** (key = code); additional photos live in **`eet-photos-extra`** (key = `<code>/<id>`); edits to artwork type / wall size / artwork size and approval status live in **`eet-edits`**. Deploys never touch these stores. Never rename them.
- Both are keyed by artwork code with non-alphanumerics replaced by `_` (e.g. `F0-03 Left` → `F0-03_Left`). Keep this mapping. If an artwork code is renamed, move its blobs to the new key in the same change.
- Deleting the Netlify site deletes its blobs.
