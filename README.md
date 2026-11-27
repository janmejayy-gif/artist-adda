# Artist Adda

An artist-to-record-label marketplace for original music. Independent artists register a song,
declare their rights and submit it to a feed that only **verified** record labels can review. Labels
shortlist, pass, express interest, message and send versioned deal proposals. Artists accept, counter
or decline — and nothing binds until the artist signs an agreement, which never transfers copyright.

> `adda` — a place where people gather to talk. The product is a listening room with an audit trail.

---

## What is actually built

| Module | State | What it does |
| --- | --- | --- |
| Authentication | ✅ | JWT sessions, bcrypt (cost 12), role-based access, suspension, password rotation invalidates sessions |
| Artist module | ✅ | Registration, profile (bio, genres, languages, skills, socials), avatar/cover, portfolio, catalogue, submission history |
| Music submission | ✅ | Song registration, demo **and** final master upload, lyrics text/file, credits, collaborators, copyright declaration, draft → submit, visibility control |
| Label module | ✅ | Registration, manual verification by staff, profile, filtered review feed, metadata browse while unverified, audio once verified |
| Admin module | ✅ | Platform stats, user management (suspend/reinstate), label verification with document access, moderation, abuse reports, platform settings, audit log, broadcast notifications |
| Submission workflow | ✅ | `DRAFT → SUBMITTED → UNDER_REVIEW → SHORTLISTED / REJECTED → LABEL_INTERESTED → NEGOTIATION → CLOSED`, enforced server-side by an explicit transition map |
| Communication | ✅ | Per-submission conversations opened by interest, threads, unread counts, in-app notifications, email adapter (console/SMTP) |
| Rights & agreements | ✅ | Originality declaration, versioned proposals (royalty, advance, territory, term, exclusivity), counter-offers, agreements with dual consent, audit trail, ownership explicitly retained |
| Discovery | ✅ | Public catalogue, artist directory, label directory, genre/language/category filters, momentum sort, artist profiles, real platform counters |
| Analytics | ✅ | Artist engagement (views, listens, interests, shortlists, monthly), label review pipeline and genre mix, admin platform statistics |
| Files | ✅ | Uploaded to disk with UUID names, MIME allow-lists, size limits, path-traversal guard; **audio streamed only through an authenticated, permission-checked endpoint** |
| Tests | ✅ | 96 API integration tests (happy paths + negative authorization) and 120 frontend tests (render, API client, route guards, error states, automated accessibility audit) |

Nothing in this repository fabricates artists, labels, testimonials or statistics. Every number on the
landing page is computed from the database, and empty states say so plainly.

---

## Stack

- **Frontend** — React 18, JavaScript (no TypeScript), Vite, React Router, hand-written CSS with a
  token system. No UI kit.
- **Backend** — Node.js 20+, Express 4, Mongoose 8, JWT, bcrypt, zod validation, multer uploads,
  helmet, CORS allow-list, rate limiting.
- **Database** — MongoDB.
- **Tests** — `node:test` + supertest (API), Vitest + jsdom + Testing Library (UI).

---

## Quickstart

Prerequisites: Node 20+, a running MongoDB (`brew services start mongodb-community` or Docker).

```bash
# 1. install
npm run install:all

# 2. backend environment (writes server/.env with a random JWT secret + admin password)
cd server && node scripts/init-env.js && cd ..

# 3. database: admin account + default platform settings (idempotent)
npm run seed

# 4. run API (:4000) and web (:5173) together
npm run dev
```

Open <http://localhost:5173>. The seed prints the bootstrap admin credentials (also stored in
`server/.env` as `ADMIN_EMAIL` / `ADMIN_PASSWORD`).

Optional clearly-labelled demo accounts (off by default):

```bash
SEED_DEMO_DATA=true npm run seed   # creates demo.artist@… and demo.label@… with sample content
```

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | API + Vite dev server together |
| `npm run dev:api` / `npm run dev:web` | Run one side only |
| `npm run build` | Build the SPA into `client/dist` |
| `npm start` | Run the API (serves `client/dist` when `NODE_ENV=production`) |
| `npm run seed` | Create admin + default settings if missing |
| `npm test` | API suite, then UI suite |
| `npm run test:api` / `npm run test:web` | One suite only |

The API suite uses a separate `artist_adda_test` database, drops it at the start, and never touches
development data.

CI runs both suites on Node 20 and 22 against a real MongoDB service, builds the SPA, and fails if a
`.env` file or a fallback JWT secret is ever committed — see
[`.github/workflows/ci.yml`](.github/workflows/ci.yml).

---

## Environment

Everything is documented in [`server/.env.example`](server/.env.example) and
[`client/.env.example`](client/.env.example). The essentials:

| Variable | Default | Notes |
| --- | --- | --- |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/artist_adda` | Local or Atlas |
| `JWT_SECRET` | — | **Required in production**; the server refuses to start without it |
| `JWT_EXPIRES_IN` | `7d` | Session lifetime |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separated CORS allow-list |
| `UPLOAD_DIR` | `uploads` | Must be a persistent volume in production |
| `MAX_AUDIO_MB` | `40` | Per-file upload cap |
| `MAIL_TRANSPORT` | `console` | `console` logs + in-app feed; `smtp` delivers |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | — | Used once by `npm run seed` |

---

## Structure

```
artist adda/
├── server/
│   ├── src/
│   │   ├── config/        env, database, constants (roles, statuses, vocabulary)
│   │   ├── models/        User, Artist/LabelProfile, Song, Submission, Review, Proposal,
│   │   │                  Agreement, Conversation, Message, Notification, Report, AuditLog,
│   │   │                  PlatformSetting
│   │   ├── middleware/    auth, roles, zod validation, uploads, error handling, rate limits
│   │   ├── services/      access rules, serializers, workflow machine, notifications, mailer,
│   │   │                  audit, settings
│   │   ├── routes/        auth, artists, labels, songs, submissions, proposals, agreements,
│   │   │                  conversations, notifications, media, discover, analytics, reports, admin
│   │   ├── seed/          idempotent seed
│   │   ├── app.js         express wiring
│   │   └── server.js      bootstrap + graceful shutdown
│   └── tests/             API integration + security suites
├── client/
│   └── src/
│       ├── api/           fetch client with token handling and blob streaming
│       ├── components/    layout, player, cards, charts, timeline, forms, icons
│       ├── context/       auth + toast providers
│       ├── pages/         public site, artist, label, admin, messaging, rights
│       ├── styles/        app styles (tokens live in public/design-tokens.css)
│       └── test/          Vitest render suite + fixtures
├── docs/                  API reference, architecture, deployment, progress report
├── Dockerfile             single image: built SPA + API
└── docker-compose.yml     Mongo + API with persistent volumes
```

---

## Roles

| Capability | Artist | Verified label | Unverified label | Admin |
| --- | --- | --- | --- | --- |
| Create songs / submit | ✅ | — | — | — |
| See own submissions | ✅ | — | — | ✅ |
| Browse label feed (metadata) | — | ✅ | ✅ | ✅ |
| Stream audio | own tracks | ✅ | ❌ | ✅ |
| Shortlist / pass / interest | — | ✅ | ❌ | — |
| Send proposals | — | ✅ | ❌ | — |
| Accept & sign agreements | ✅ | — | — | — |
| Read private label notes | — | own notes | — | ✅ |
| Verify labels / moderate / settings | — | — | — | ✅ |

Full endpoint list and permission matrices: [`docs/API.md`](docs/API.md).

---

## Design & accessibility

Dark-first "late-night listening room" palette (warm ink, aged paper, brass) with a warm paper light
theme, all driven by tokens in `client/public/design-tokens.css`. Display type is Instrument Serif,
body is IBM Plex Sans, data is IBM Plex Mono. Contrast is not asserted by hand: an automated test
parses the token file and computes real WCAG ratios for every pair the UI renders, including badge
text over translucent backgrounds — all clear AA (lowest 4.73:1). Reduced-motion preferences are
respected, focus rings are always visible, the player is a real labelled range input, and dialogs trap
Escape and return focus. Page structure (one `h1`, unique ids, labelled controls, named buttons,
`alt` on every image) is asserted by the same suite.

---

## Known limitations

Documented rather than hidden — see [`docs/PROGRESS.md`](docs/PROGRESS.md) for the full list.

- **File storage is local disk.** A single-instance deployment works; multi-instance needs the S3
  adapter described in `docs/DEPLOYMENT.md` (the interface is isolated in `middleware/upload.js`).
- **Email defaults to the console transport.** Real delivery needs SMTP values; the adapter is
  already in place (`services/mailer.js`).
- **No real-time transport.** Message and notification badges poll (20s / 60s). WebSockets would be
  the next step.
- **No payments.** Deal terms are recorded; money movement is out of scope and not simulated.
- **No rate-limit persistence.** Limits are in-process, fine for one instance, not for a cluster.
- **Visual QA is jsdom-based.** The integrated browser tool is unavailable in this environment, so
  rendering is verified by the test suite plus a production-build serving check rather than by
  looking at the page. A human should still click through once on a real browser.

---

## License

Proprietary — built for the Artist Adda project. Third-party dependency licences apply.
