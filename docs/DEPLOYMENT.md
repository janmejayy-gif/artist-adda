# Deployment

The app ships as either **one process** (API + built SPA) or **two** (static SPA + API). One process is
simpler and is the default; split hosting is documented for teams that want a CDN for the frontend.

## Pre-flight checklist

- [ ] `JWT_SECRET` set to 48+ random bytes (`openssl rand -hex 48`) — the API refuses to boot in
      production without it.
- [ ] `NODE_ENV=production`.
- [ ] `MONGO_URI` points at a real database with auth enabled.
- [ ] `CLIENT_ORIGIN` lists exactly the browser origins you serve (no wildcards).
- [ ] `UPLOAD_DIR` is on a **persistent** volume (or the S3 adapter is in place).
- [ ] Mail transport configured, or you accept console-only email.
- [ ] `npm test` is green.
- [ ] Admin account created (`npm run seed`) and its password rotated.

---

## 1. Database — MongoDB Atlas (or any managed MongoDB)

1. Create a cluster and a database user with `readWrite` on `artist_adda`.
2. Network access: allow your host’s egress IPs (or `0.0.0.0/0` only for a first setup, then tighten).
3. Copy the SRV string:
   `MONGO_URI=mongodb+srv://<user>:<pass>@<cluster>/artist_adda?retryWrites=true&w=majority`
4. Seed once from your machine or a one-off job:
   ```bash
   cd server && MONGO_URI="<atlas-uri>" ADMIN_EMAIL=you@domain.tld node src/seed/seed.js
   ```

Indexes are created automatically by Mongoose on first model use. Do not drop them — the partial
unique index `one_open_submission_per_song` is a business rule, not an optimisation.

---

## 2. Option A — single service (recommended)

Works on Render, Railway, Fly.io, a VPS, or any container host. The included `Dockerfile` builds the
SPA, then runs the API which serves it.

```bash
docker build -t artist-adda .
docker run -p 4000:4000 \
  -e NODE_ENV=production \
  -e MONGO_URI="mongodb+srv://…" \
  -e JWT_SECRET="$(openssl rand -hex 48)" \
  -e CLIENT_ORIGIN="https://app.your-domain.example" \
  -e MAIL_TRANSPORT=smtp -e SMTP_HOST=… -e SMTP_USER=… -e SMTP_PASS=… \
  -v artist-adda-uploads:/app/server/uploads \
  artist-adda
```

Health endpoint: `GET /api/health` → `{ status: "ok", database: "connected" }`.

### Render

- New → Web Service → this repo → Docker.
- Add the env vars above; attach a **persistent disk** mounted at `/app/server/uploads`.
- Health check path: `/api/health`.
- Free instances sleep; a paid instance keeps uploads and polling responsive.

### Railway

- New project → Deploy from repo (Dockerfile detected).
- Add a MongoDB plugin or use Atlas; add a volume mounted at `/app/server/uploads`.

### Fly.io

```bash
fly launch --dockerfile Dockerfile
fly volumes create uploads --size 10
fly secrets set JWT_SECRET=… MONGO_URI=… CLIENT_ORIGIN=https://app.your-domain.example
# in fly.toml: [mounts] source = "uploads" destination = "/app/server/uploads"
fly deploy
```

---

## 3. Option B — split hosting (SPA on a CDN, API elsewhere)

**Frontend (Vercel/Netlify/Cloudflare Pages)**

- Build command: `npm run build` with root directory `client`.
- Output directory: `dist`.
- Env: `VITE_API_URL=https://api.your-domain.example/api`.
- Add a rewrite so client-side routes resolve to `index.html`:
  - Vercel: `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }`
  - Netlify: `/* /index.html 200`

**Backend**

- Deploy the API only (`npm start` in `server/`), with `CLIENT_ORIGIN=https://app.your-domain.example`.
- Leave `CLIENT_DIST_DIR` unset; the API will not try to serve a SPA it does not have.

> CORS is an allow-list. A mismatched `CLIENT_ORIGIN` shows up as blocked requests in the browser
> console, not as a server error — check it first when the frontend “cannot reach the API”.

---

## 4. Option C — docker compose (self-hosted)

```bash
JWT_SECRET="$(openssl rand -hex 48)" CLIENT_ORIGIN=http://localhost:4000 docker compose up --build
```

Then seed inside the container:

```bash
docker compose exec api node src/seed/seed.js
```

Compose is for a single-box deployment. It is not a cluster: rate limits are per-process and uploads
are on a named volume.

---

## 5. Storage: moving off local disk

Local disk is fine for one instance. For multiple instances (or serverless), implement an
S3-compatible adapter:

1. `middleware/upload.js` — replace the multer disk storage with `multer.memoryStorage()` and upload
   the buffer, storing the object key in `file.path` (add `file.storage = 's3'`).
2. `routes/media.js` — `sendStoredFile()` becomes a redirect to a short-lived signed URL (or a
   `GetObject` stream). Keep the existing access checks *before* signing.
3. `discardUpload()` — delete the object instead of `unlink`.
4. Keep the MIME allow-lists and size caps: they are enforced at upload time regardless of backend.

Nothing in the models, services or frontend changes.

---

## 6. Email

```
MAIL_TRANSPORT=smtp
SMTP_HOST=smtp.postmarkapp.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<token>
SMTP_PASS=<token>
MAIL_FROM="Artist Adda <no-reply@your-domain.example>"
```

Verify DNS (SPF/DKIM) at the provider. Until then `MAIL_TRANSPORT=console` keeps the product fully
usable: every notification is still written to the in-app feed.

---

## 7. After the first deploy

1. Sign in as the seeded admin, open **Settings**, and set the platform name, support email and
   announcement.
2. Confirm `requireLabelVerification` is **on**.
3. Register a label, upload a verification document, and walk the admin queue once end to end.
4. Submit one real song and confirm audio streams in a private window (should be blocked for a
   non-verified label, allowed for a verified one).
5. Set up backups: Atlas continuous backups, or `mongodump` on a schedule. Uploads live outside the
   database — back them up separately.
6. Add monitoring on `GET /api/health` and on process logs (`[error]` lines are server-side failures).

## 8. Security checklist

- `helmet` is enabled with a cross-origin resource policy suitable for self-served uploads.
- CORS is an explicit allow-list; credentials are not enabled, tokens travel in the `Authorization`
  header.
- Passwords use bcrypt cost 12; changing a password or suspending an account bumps `tokenVersion` and
  invalidates every existing token.
- Uploads are type/size constrained, renamed, and re-checked before serving.
- Audio, lyrics and verification documents are permission-checked on every request.
- All write paths are zod-validated; regex searches are escaped.
- `AuditLog` records sensitive actions with actor, IP and user agent.
- Rate limits: 30 auth attempts / 15 min, 40 messages / min, 60 uploads / h, 300 requests / min.

## 9. Scaling notes

| Concern | Current | Next step |
| --- | --- | --- |
| Rate limits | In-process | Redis store (`rate-limit-redis`) |
| Uploads | Local volume | S3 adapter (above) |
| Live messaging | 20 s polling | WebSocket/SSE |
| Search | Regex + indexes | Atlas Search / Meilisearch |
| Email | Inline send | Queue (BullMQ/SQS) with retries |
| Session revocation | `tokenVersion` | Add a denylist for instant global logout |
