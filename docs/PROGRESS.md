# Development progress report

Last updated after the build described below. This is the honest state of the project: what works,
what was verified, and what is deliberately left for later.

## Phase 1 — Repository audit & architecture

**Finding:** the working directory was empty — no git repository, no code, no configuration. The
machine had Node 26.12, npm 11.20, and MongoDB 8.0.34 already running on `127.0.0.1:27017`, with the
npm registry reachable.

**Decision:** build the recommended stack from scratch (React + Express + MongoDB) with the existing
MongoDB instance as the database. No architecture was replaced because none existed. The recommended
JavaScript-only constraint was kept: no TypeScript anywhere.

## Phase 2 — Design system & branding

- `client/public/design-tokens.css`: dark-first "late-night listening room" palette (warm ink
  `#0f0d10`, aged paper `#f4ede2`, brass `#d2a24c`) plus a warm paper light theme.
- Type: Instrument Serif (display), IBM Plex Sans (body), IBM Plex Mono (data/labels) — chosen for an
  editorial/music-business register rather than a default UI stack.
- All 17 text/background pairings checked with the contrast tool; lowest ratio 5.09:1 (AA normal text
  in both themes).
- `client/src/styles/app.css`: layout, hero, ledger panel, dashboards, player, chat, tables, modal,
  toast, responsive breakpoints at 1080/860/560 px.

## Phase 3 — Public website

Landing (hero + live public submission ledger + real counters + position statement + three-step
process + genre rail + public catalogue + verified label directory + artist signals + CTA),
`/how-it-works`, `/discover` (filters: search, genre, language, sort), `/artists`, `/artists/:id`,
`/labels`, `/labels/:id`, `/login`, `/register`, 404. Every numeric claim is fetched from the API;
empty databases produce explanatory empty states, not invented content.

## Phase 4 — Authentication & authorization

JWT (7 d) with `tokenVersion` invalidation, bcrypt cost 12, register/login/me/update/change-password,
role guards (`artist` / `label` / `admin`), suspension that blocks login and invalidates tokens,
rate-limited auth endpoints, zod validation with field-level errors. Session restore on boot; global
401 handling clears the client session.

## Phase 5 — Artist dashboard & profiles

Dashboard (engagement metrics, status distribution chart, six-month series, submission list with
stats, catalogue with draft/declaration warnings, quick actions), profile editor (identity, tagline,
bio, genres, languages, skills, socials, avatar/cover upload, portfolio add/remove, completeness %).

## Phase 6 — Song upload & submission

Song creation, edit, demo **and** final master upload with client-side duration probing, cover art,
lyrics text + file attachment, credits and collaborators, signed copyright declaration (locked while
under review), catalogue view, and submission with category/visibility/pitch. Blocking rules verified:
audio required, declaration required, one open submission per song, capped submissions when the
platform setting demands it.

## Phase 7 — Label dashboard & discovery

Label dashboard (verification state, available submissions, review pipeline, monthly activity, genre
mix), profile editor with logo and verification-document upload, filtered review feed (search, genre,
language, category, sort by newest/trending/oldest), private shortlist with state filters and notes,
and a submission review page with shortlist/pass/interest and a proposal builder.

Verification rules: unverified labels can browse metadata but cannot stream audio, review, or send
proposals. First open by a verified label records a view and moves the submission to `UNDER_REVIEW`.

## Phase 8 — Admin dashboard

Overview (real counters, status columns, monthly series, genre distribution, top labels, recent
audit, “needs attention” queue), people management (search/role/status, suspend with reason,
reinstate, self-protection guards), label verification queue with private document access and a
decision note, platform submission moderation, abuse report triage, platform settings, append-only
audit log viewer, and broadcast notifications.

## Phase 9 — Messaging & notifications

Per-submission conversations created by interest, thread view, send/reply, unread counters, read
receipts, notification feed with read/read-all, nav badges, polled refresh, email adapter with
console and SMTP transports.

## Phase 10 — Rights & agreements

Originality/ownership declaration with version stamp, versioned proposals (royalty, advance, currency,
territory, term, exclusivity, notes), counter-offers that preserve every version, decline/withdraw,
acceptance that creates a `pending_artist_consent` agreement, artist signature that activates it and
closes the submission, termination with reason, and an embedded audit trail. `ownership` is written
immutable on every agreement: retained by artist, no copyright transfer.

## Phase 11 — Analytics & search

Artist analytics, label analytics, admin statistics — all computed with MongoDB aggregations. Search
covers submissions (title, artist, pitch), artists (name, bio, skills, city) and labels (name, about,
location) with escaped regex input, plus genre/language/category filters and momentum sorting.

## Phase 12 — Backend ↔ frontend integration

Single typed `api` client (JSON + multipart + authenticated blobs), shared serializers, role-aware
pages, shared submission page whose controls come from server-returned `permissions`, protected
routes with post-login return path, toast/error surfacing of server field errors.

## Phase 13 — Security & performance

Helmet, CORS allow-list, rate limits, zod validation everywhere, bcrypt, token invalidation, upload
MIME/size/name hardening, path-traversal guard, permission re-checks on media, escaped regex, no
secret defaults in production, audit logging, indexes for every hot query, `.lean()` + pagination,
HTTP Range streaming.

## Phase 14 — Testing & bug fixing

- **API: 72 tests, all passing** (`cd server && npm test`) covering registration/login, duplicate
  email, weak passwords, profile updates, portfolio, upload rejection, declaration locking, the full
  submit → review → shortlist → interest → proposal → counter → accept → sign → close flow, messaging,
  notifications, analytics, admin stats/users/verification/settings/audit/broadcast, plus a dedicated
  security suite (role separation, cross-account isolation, unverified-label limits, invite-only
  visibility, token rotation, report deduplication, payload limits, invalid ids, enum rejection).
- **Frontend: 30 render tests, all passing** (`cd client && npm test`) mounting every page with
  deterministic fixtures, asserting real headings, data and permission-dependent controls.
- **Production build verified**: `npm run build` succeeds (388 kB JS / 31 kB CSS, 103 kB gzipped) and
  a production server served `/`, `/discover` (SPA fallback), `/api/health` and
  `/design-tokens.css` from one process.
- Bugs found and fixed during this phase: MongoDB refuses a compound index across two array fields
  (removed); a partial index with `$in` is unsupported (introduced the explicit `isOpen` flag); a
  non-owner artist received 403 (resource exists) instead of 404 for another artist’s song; a Node 26
  global `localStorage` stub broke jsdom tests (in-memory shim in test setup); the env generator wrote
  to the repo root instead of `server/`.

## Phase 15 — Deployment preparation

`Dockerfile` (multi-stage: SPA build → API runtime, non-root user, healthcheck), `.dockerignore`,
`docker-compose.yml` with Mongo + persistent upload volume, `server/.env.example`,
`client/.env.example`, boot refusal when `JWT_SECRET` is missing in production, production SPA
serving with SPA fallback, graceful shutdown, and `docs/DEPLOYMENT.md` with Atlas/Render/Railway/Fly/
Vercel instructions and an S3 migration plan.

## Phase 16 — Documentation & final audit

`README.md` (features, quickstart, scripts, env table, roles matrix, limitations),
`docs/API.md` (every endpoint, error model, lifecycle, curl walkthrough),
`docs/ARCHITECTURE.md` (layers, data model, invariants, trade-offs),
`docs/DEPLOYMENT.md`, this report, and `COVEXCODE.md` for the environment quirks that cost time.

---

## Verified working (evidence)

| Check | Command | Result |
| --- | --- | --- |
| API suite | `cd server && npm test` | 96 passed, 0 failed |
| UI suite | `cd client && npm test` | 120 passed, 0 failed |
| Production build | `cd client && npm run build` | built in ~0.6 s (389 kB JS / 31 kB CSS) |
| Single-process serving | `NODE_ENV=production PORT=4100 node server/src/server.js` | `/`, `/discover`, `/login`, `/api/health`, `/design-tokens.css` all 200; `/api/nope` 404 |
| Live dev server | booted API + Vite, checked with `curl` | health, meta, stats, songs, artists, labels 200; submissions/me/admin 401 |
| Real end-to-end flow | scripted through the HTTP API only | artist → song → audio → declaration → submit → verify label → review → interest → proposal |
| Contrast | automated test over the token file | 32 pairs, all AA; lowest 4.73:1 |

## Phase 17 — Continuation session: audit, bug fixing, CI and accessibility

Resumed from the committed state. Everything above was re-verified rather than trusted: both suites
were run from scratch (not assumed), the seed was executed, and the app was booted to test the
**running** server rather than only the test harness.

### Verified independently in this session

| Check | Command / method | Result |
| --- | --- | --- |
| API suite | `cd server && npm test` | 96 passed, 0 failed |
| UI suite | `cd client && npm test` | 120 passed, 0 failed |
| Seed | `cd server && npm run seed` | 8 setting keys, admin present, idempotent |
| Live API | `curl` against the running dev server | 6 public endpoints 200, 3 protected endpoints 401 |
| SPA + assets | `curl` | `/` 200, `/design-tokens.css` 200 |
| Production single process | `NODE_ENV=production PORT=4100 node src/server.js` | `/`, `/discover`, `/login`, `/api/health`, `/design-tokens.css` all 200; `/api/nope` correctly 404 (not swallowed by the SPA fallback); fallback serves the hashed bundle |

No `TODO`/`FIXME`/stub markers exist in either codebase — the features listed above are implemented,
not scaffolded.

### Bugs found and fixed in this session

1. **Artist “label views” was meaningless.** `GET /submissions/:id` incremented `views` on *every*
   label page load and on every admin inspection, despite a comment claiming “first open”. The
   metric therefore measured refreshes, not label interest. Now counted once per label (first ever
   open) via an atomic upsert, and admin inspections do not count. Also fixed the response returning
   the stale pre-increment count.
2. **Invite-only submissions were only protected on the detail endpoint.** A verified but uninvited
   label could review, shortlist, express interest in or propose on an invitation-only submission by
   knowing its id — and the review row that created then unlocked it. New `assertCanEngage` guard in
   `services/access.js`, applied to review, interest and proposal routes.
3. **`POST /proposals` was completely broken for fresh submissions.** It stepped `SUBMITTED →
   UNDER_REVIEW` and then attempted the illegal `UNDER_REVIEW → NEGOTIATION` jump, so every proposal
   on a new submission returned 409. Added `pathToStatus`/`advanceStatus` to the workflow service to
   walk the shortest legal route (also fixes admin rejection from `NEGOTIATION`).
4. **Admin list filters were passed straight into MongoDB.** `?status[$ne]=resolved` became an
   operator object and bypassed the filter. Admin report and submission queries are now zod-validated.
5. **Conversations could reference any submission.** `POST /conversations` accepted a `submissionId`
   the caller could not see and echoed its title/status back through `GET /conversations/:id`. Now
   checked with `assertCanViewSubmission`.
6. **A role change left the account permanently broken.** Promoting an artist to label created no
   `LabelProfile`, so `/labels/me` 404'd forever. The profile is now upserted on role change.
7. **Login swallowed the field-level email error.** The error was passed to `TextInput` (which only
   styles the border) instead of `Field` (which renders the message), so “that email is not
   registered” never appeared.
8. **Discover showed “nothing matches those filters” under a failed request.** A broken API looked
   like an empty catalogue; the empty state is now suppressed while an error is shown.
9. **Two light-theme colours failed WCAG AA.** Automated contrast measurement found `--accent` on
   `--accent-soft` at 4.46:1 and `--warning` on `--warning-soft` at 4.44:1 — both below the 4.5:1
   threshold for normal text, and both used by badge text. Corrected to `#855a1b` and `#855808`
   (now 4.75:1 and 4.73:1). The earlier hand-checked figure (“lowest pair 5.09:1”) had missed the
   translucent badge backgrounds entirely.

### Added in this session

- **CI pipeline** (`.github/workflows/ci.yml`): both suites on Node 20 and 22 against a real MongoDB
  service, SPA build, plus a secret-scan job that fails if a `.env` is tracked or a fallback JWT
  secret appears in source. Both scan checks were run locally against the current tree and pass.
- **Automated accessibility audit** (`client/src/test/accessibility.test.jsx`, 53 tests): parses
  `design-tokens.css` and computes real WCAG ratios for the pairs the UI renders (compositing
  translucent backgrounds), plus structural checks per page — exactly one `h1`, unique ids, every
  control labelled, every button/link named, every image with `alt`.
- **API client tests** (16) covering token handling, multipart, aborts, network failure, non-JSON
  error bodies and the 401 session-expiry hook — previously untested core logic.
- **Route guard, error-state and component tests** (21) for `ProtectedRoute`, failed-request
  surfacing with retry, login rejection, pagination boundaries and unknown-status fallback.
- **Backend edge-case suite** (24) for the fixes above plus settings gates, pagination clamping,
  listen counting on range requests and single-shot agreement consent.

---

## Phase 18 — Editorial redesign, theme toggle, intro video, curated artists

Resumed from the exact point the previous session stopped: the token rewrite,
`ThemeContext.jsx` and `index.html` were written but `main.jsx` was never wired, so
the theme system was inert and there was **no visible toggle at all**.

### Light/dark toggle (the critical bug) — fixed

| Requirement | Implementation |
| --- | --- |
| Visible control in the header | `ThemeToggle` sits in `.nav-actions` on every page, and again in the mobile menu |
| Recognisable icon + label | Sun icon (currently dark) / moon (currently light); the label names the mode you switch **to** |
| Accessible | `aria-pressed`, `aria-label="Switch to light/dark mode"`, `title` tooltip |
| One click, no reload | `ThemeProvider` sets `data-theme` on `<html>`; all tokens swap at once |
| Persists | `localStorage['artist-adda.theme']` |
| System preference first visit | `resolveTheme()` falls back to `prefers-color-scheme`, and keeps following it until the visitor chooses |
| No flash | Inline boot script in `index.html` sets `data-theme` before first paint; `theme-color` meta also updates |
| Default is ambient white | `:root` is now the light palette; dark is an opt-in `[data-theme="dark"]` block |

Both directions are covered by `client/src/test/theme-toggle.test.jsx` (11 tests),
including dark → light, persistence across a remount (refresh) and across route
changes.

### Editorial design system

`client/public/design-tokens.css` rewritten to the chosen direction: warm ambient
white `#f8f8f6`, ink `#171717`, hairline borders `#e6e6e3`, near-square radii,
ambient-only shadows. Space Grotesk for display, Inter for body, IBM Plex Mono for
data. Type scale extended to `--text-mega` for the oversized hero. Every existing
class name was preserved so all 30+ pages keep working; a new **editorial layer** at
the end of `app.css` re-expresses nav, hero, sections, artist/music listings, genre
rail and footer as ruled, spacious, image-led layouts.

One real break was caught and fixed: the rewrite dropped `--shell-pad`, which
`app.css` uses for page gutters. A token audit script now confirms both the
stylesheet and the JSX reference no undefined custom properties.

`--text-muted` is `#6b6b6b`, not the specified `#737373`: #737373 measures 4.19:1 on
the sunken surface, below AA. The automated contrast test enforces this.

### Landing page

Masthead rule, oversized uppercase hero (“Independent voices. Extraordinary music.”),
editorial image band with caption, `ARTISTS / MUSIC / LABELS` category rail with real
counts, ruled stat strip, position statement, three-step process, the public
catalogue as a numbered tracklist with hairlines, genre rail, artists, labels, CTA.
Every figure is fetched from the API; nothing is hardcoded.

### Curated featured artists (adapted from the uploaded archive)

New `FeaturedArtist` model, admin-curatable, seeded idempotently, exposed at
`GET /api/discover/featured-artists` and rendered as an editorial grid.

- Preserves the supplied names and roles verbatim: **Madhur Sharma —
  Singer-Songwriter**, **Janmejay Tiwari — Producer & Director**.
- **Next Big Sound — Multi-Genre Creator** is stored with `isPlaceholder: true` and
  rendered with a visible “Open slot” marker so it can never read as a real member.
- No biography, follower count, stream total, award or social link is invented. A
  test asserts those keys never appear in the payload.
- The archive's `via.placeholder.com` image URLs were **not** copied; tiles use a
  typographic initial over a hatched panel until authentic portraits are supplied.

### Actual introductory video — delivered and verified

`client/public/videos/artist-adda-intro.mp4` — a real, playable file rendered with
ffmpeg from 360 original Pillow-generated frames (no stock footage, no third-party
imagery, no audio track).

| Property | Verified value |
| --- | --- |
| Path | `client/public/videos/artist-adda-intro.mp4` |
| Container / codec | MP4 / H.264 (High), `yuv420p` |
| Duration | 12.000 s exactly (360 frames @ 30 fps) |
| Resolution | 1920 × 1080 |
| Size | 506 kB |
| Audio | none (silent by design — nothing can autoplay sound) |
| Poster | `client/public/videos/artist-adda-intro-poster.jpg` |
| Reproducible | `python3 client/scripts/render-intro.py` |

Served correctly from the production build: `Content-Type: video/mp4`,
`Accept-Ranges: bytes`, and a `Range: bytes=0-1023` request returns
`206 Partial Content` with the right `Content-Range`, so seeking works.

Behaviour: real `<video>` element, muted + `playsInline`, Skip Intro always visible,
Escape skips, plays once per browser **session** (`sessionStorage`), never on deep
links, skipped entirely under `prefers-reduced-motion`, falls back to the poster if
the file fails, and has a 14 s safety timeout so a stall can never trap the visitor.

### Test results in this session

| Suite | Result |
| --- | --- |
| API (`cd server && npm test`) | **98 passed, 0 failed** |
| UI (`cd client && npm test`) | **147 passed, 0 failed** |
| Production build | succeeds (394 kB JS / 46 kB CSS) |
| Video over HTTP | `video/mp4`, `206` on range requests |

---

## Remaining issues & next steps (documented, not hidden)

1. **GitHub push was not possible.** There is **no git remote configured** in this
   clone, `gh` is not installed, and no credentials are available here. All work is
   committed locally on `main`; pushing needs
   `git remote add origin https://github.com/janmejayy-gif/Adda-Artist-.git` and
   `git push -u origin main` from an authenticated machine. Nothing was force-pushed
   or rewritten.
2. **ZIP content partially integrated.** Released and verified: the three curated
   featured artists. **Not yet adapted**: the Web Audio piano login, the password
   strength meter on signup, and the forgot-password flow. The forgot-password item
   is deliberate — a real reset needs expiring single-use tokens plus SMTP, and
   faking it would be worse than omitting it.
3. **AI assistant is not implemented.** Doing it honestly needs a server-side
   provider key (`AI_API_KEY`) with a route, rate limit and input validation. No key
   is configured in this environment, so anything built would be a static responder —
   which the brief explicitly says not to pass off as AI.
4. **Browser-console verification is still impossible** in this environment; visual
   QA remains jsdom + the automated contrast/structure audit + HTTP serving checks.
5. Object storage, real SMTP delivery, real-time messaging, in-process rate limits,
   no payment accounting, and regex search all remain as previously documented.
6. **Two product decisions still open:** one label rejecting moves the *global*
   submission status to `REJECTED` (hiding it from other labels), and a signed
   agreement closes the submission so the signing label loses audio access.

### Closed since the previous report

- ~~No visible light/dark toggle~~ — added to the header on every page, both
  directions tested.
- ~~No actual intro video~~ — real 12 s H.264 MP4 rendered, verified and served with
  range support.
- ~~Landing page not yet editorial~~ — rebuilt in the selected direction.
- ~~No curated featured artists~~ — database-backed and seeded.

---

## Remaining issues & next steps (documented, not hidden)

1. **Browser-console verification is still not possible.** The integrated browser tool is
   unavailable in this client, so visual QA is replaced by the jsdom suite, the accessibility audit
   and a production-build serving check. A human should click through once on a real browser.
2. **Object storage** is not implemented; only local disk with a documented adapter path. Multi-instance
   deployments need it.
3. **Real email delivery** requires SMTP credentials; the console transport is the default and the
   in-app feed works regardless.
4. **No real-time messaging.** Polling intervals are 20 s (thread) and 60 s (badges).
5. **Rate limits are in-process**, so they do not coordinate across instances.
6. **No payment/royalty accounting.** Deal terms are recorded; there is no money movement, by design.
7. **Two product decisions are open, not bugs:** one label rejecting moves the *global* submission
   status to `REJECTED` (hiding it from other labels), and a signed agreement closes the submission so
   the signing label loses audio access to the track it licensed. Both are flagged for a product call.
8. **Search is regex-based** — fine at this scale, needs Atlas Search or Meilisearch for large
   catalogues.
9. **The public discovery feed intentionally hides audio**, including for anonymous visitors. If a
   public preview player is ever wanted, it should be an explicit per-submission opt-in.

### Closed since the previous report

- ~~No CI pipeline~~ — added, runs both suites and a secret scan.
- ~~No automated accessibility audit~~ — added; it immediately found and fixed two AA failures.
- ~~`COVEXCODE.md`~~ — written, with the environment quirks that cost time.
