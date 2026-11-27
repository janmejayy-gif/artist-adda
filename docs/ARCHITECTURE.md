# Architecture

## Shape

```
React SPA (Vite)  ──fetch/JSON──▶  Express API  ──mongoose──▶  MongoDB
        │                              │
        └──authenticated blob fetch────┴──▶  disk (uploads/) behind permission checks
```

A single API process serves both `/api/*` and, in production, the built SPA from `client/dist`. The
frontend holds no secrets and never talks to MongoDB directly. Domain rules live in the API — the UI
mirrors them but is never the enforcement point.

## Layers

| Layer | Files | Responsibility |
| --- | --- | --- |
| Transport | `routes/*.js` | HTTP shape, auth guards, parsing, status codes |
| Rules | `services/*.js` | Access control, state machine, serialization, notifications, settings, audit |
| Domain | `models/*.js` | Schemas, indexes, small instance methods (`setPassword`, `recordStatus`, `declarationComplete`) |
| Platform | `config/*`, `middleware/*` | Env, DB, vocabulary, validation, uploads, errors, limits |

Routes never assign `submission.status` directly — they call `transitionStatus()` in
`services/workflow.js`, which validates against `STATUS_TRANSITIONS`, writes history, audits and
notifies. This is the single most important invariant in the codebase.

## Data model

```
User ──1:1──▶ ArtistProfile
  │
  ├──1:1──▶ LabelProfile
  │
  ├──1:N──▶ Song ──1:1(open)──▶ Submission ──1:N──▶ Review (per label)
  │                                   │
  │                                   ├──1:N──▶ Proposal ──1:1──▶ Agreement
  │                                   └──1:N──▶ Conversation ──1:N──▶ Message
  ├──1:N──▶ Notification
  └──1:N──▶ Report / AuditLog
```

### Why a `Song` is separate from a `Submission`

A song is an asset: audio (demo **and** final), cover, lyrics, credits, collaborators, and a signed
declaration. A submission is a marketplace event: category, visibility, status, history. Keeping them
apart makes “submission history” real — a rejected submission closes and the same song can be
resubmitted later, without duplicating files or credits.

Denormalised fields (`title`, `genre`, `language`, `artistStageName`) are copied onto the submission
so label-side filtering, search and sorting never need a join.

### Why reviews are per label

Each label’s opinion is its own document: state, rating, private note, first-viewed time. The
submission holds aggregate counters (`shortlistCount`, `interestCount`, `rejectionCount`) recomputed
from the review collection after every decision. An artist sees *who* shortlisted or showed interest
but never the private note; an admin sees everything; a label only ever sees its own review.

### One open submission per song

Enforced by a **partial unique index** on `submission.song` where `isOpen: true`. `isOpen` is
maintained by `recordStatus()` (true for `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`,
`LABEL_INTERESTED`, `NEGOTIATION`). A partial index on a status `$in` list is not supported, which is
why the boolean exists.

## Authorization

`services/access.js` is the only place that answers “may this user see/listen?”.

- **Viewing** a submission: admin, owning artist, or a label when visibility is `public`/`labels_only`
  and the status is active; `invite_only` requires an existing review by that label.
- **Listening**: admin, owning artist, or a label that passes viewing **and** is verified (when
  `requireLabelVerification` is on). Anonymous users can never stream.
- **404 over 403** where resource existence would itself leak information (another artist asking for
  a song, for example).

Every guard is re-checked at the media route. The frontend never receives a durable audio URL — it
fetches a blob with the bearer token, and the object URL dies with the component.

## Files

`middleware/upload.js` owns storage:

- UUID filenames; the extension comes from the validated MIME type, never the client filename.
- MIME allow-lists per kind (audio / image / lyrics), size caps from env.
- Stored paths are **relative** in MongoDB; `resolveStoredPath()` refuses anything escaping
  `UPLOAD_DIR`.
- A failed request discards the uploaded file (`discardUpload`) so nothing orphans.

To move to object storage, replace `storage()` and the two readers (`sendStoredFile`,
`resolveStoredPath`). Nothing above that layer knows where bytes live.

## Notifications & email

`services/notifications.js` writes an in-app `Notification` and optionally sends email through
`services/mailer.js`:

- `MAIL_TRANSPORT=console` (default) logs the message; the in-app feed is unaffected.
- `MAIL_TRANSPORT=smtp` uses nodemailer with `SMTP_*` variables.
- The `sendMail` interface is intentionally narrow so SES/Resend/Postmark can be dropped in.

Email failure never fails the request that triggered it.

## Audit

`AuditLog` is append-only: registrations, logins, submissions, transitions, reviews, proposals,
agreements, consents, terminations, verifications, suspensions, settings changes, broadcasts. The
agreement itself also carries an embedded `audit[]` so a signed deal is self-contained even if the
platform log is pruned.

## Settings

`PlatformSetting` is a key/value store with a 15-second in-process cache, invalidated on write.
Public settings (name, tagline, announcement, registration/discovery switches) are exposed through
`/api/discover/meta`; sensitive ones stay admin-only.

## Frontend structure

- `api/client.js` — one `fetch` wrapper: bearer token from storage, typed `ApiError` with field
  details, `blob()` for protected binaries, and a global 401 handler that clears the session.
- `context/AuthContext.jsx` — session restore on boot, login/register/logout, derived role flags.
- `components/` — layout, audio player, cards, charts, timeline, proposal form, shared form controls.
- `pages/` — public site, artist workspace, label workspace, admin, messaging, rights. The submission
  detail page is shared by all three roles and switches its controls from server-returned
  `permissions`, so the UI cannot drift from the API’s authorization.

## Performance notes

- Compound indexes cover the real queries: `{status, submittedAt}`, `{genre, language, status}`,
  `{artist, createdAt}`, `{label, state, updatedAt}`, `{user, read, createdAt}`.
- Lists use `.lean()` and pagination; dashboards aggregate in MongoDB, not in JS.
- Audio streams with HTTP Range support, so seeking does not re-download the track.

## Deliberate trade-offs

| Decision | Why | Cost |
| --- | --- | --- |
| JWT in `localStorage` | Simplest SPA flow, no cookie/CSRF complexity | XSS would expose the token; mitigated by React escaping and no `dangerouslySetInnerHTML` |
| Local disk uploads | Zero external dependencies for a working product | Needs a volume per instance; S3 adapter documented |
| Polling for messages/badges | Avoids a socket server in v1 | Up to 20 s lag |
| Polling-free audit writes | Audit failures must not fail user actions | A dropped log entry is logged, not retried |
| No soft-delete for submissions | Status `CLOSED` already means “out of play” | History is preserved by design |
