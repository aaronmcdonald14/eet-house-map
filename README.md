# EET House – Wall Graphics Map

Interactive floor plans for the EET House wall graphics. Hover a room for its artwork codes, click for full details, and upload a reference photo per code. Photos are stored in Netlify Blobs and shared with everyone who opens the site.

- `public/index.html` – the whole site (map data is embedded)
- `netlify/functions/photos.mjs` – photo API (`/api/photos`, `/api/photo?code=…`)

Optional: set an `UPLOAD_PASSWORD` environment variable in Netlify to require a password before anyone can upload or remove photos.
