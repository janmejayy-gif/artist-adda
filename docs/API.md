# Artist Adda — API reference

Base URL: `http://localhost:4000/api` (dev). All responses are JSON.

- **Auth:** `Authorization: Bearer <jwt>` on every endpoint marked “auth”.
- **Validation:** request bodies and params are validated with zod; failures return `422` with
  `error.details[] = [{ field, message }]`.
- **Pagination:** list endpoints accept `page` (1-based) and `limit` (max 100) and return
  `{ items, pagination: { page, limit, total, pages, hasMore } }`.
- **Rate limits:** 30 auth attempts / 15 min, 40 messages / min, 60 uploads / hour, 300 requests / min.

## Error shape

```json
{
  "error": {
    "message": "Please correct the highlighted fields.",
    "code": "VALIDATION_ERROR",
    "details": [{ "field": "title", "message": "Give your song a title" }]
  }
}
```

| Status | Meaning here |
| --- | --- |
| 400 | Malformed request / duplicate account |
| 401 | Missing, expired or invalidated session |
| 403 | Authenticated but not allowed (role, ownership, unverified label) |
| 404 | Not found — also used instead of 403 where revealing existence would leak data |
| 409 | Illegal state transition, duplicate open submission, closed submission |
| 413 | Upload exceeds the size limit |
| 422 | Validation failure or unsupported file type |
| 429 | Rate limited |

---

## Health

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/health` | — | `{ status, env, database, uptimeSeconds }` |

## Authentication

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/auth/register` | — | `{ name, email, password, role: artist\|label, stageName?, labelName?, labelType?, genres[], languages[], website? }` → session |
| POST | `/auth/login` | — | `{ email, password }` → session |
| GET | `/auth/me` | auth | Session + `artist` or `label` profile + unread count |
| PATCH | `/auth/me` | auth | `{ name?, phone? }` |
| POST | `/auth/change-password` | auth | `{ currentPassword, newPassword }` → new token; **all older tokens stop working** |

Session payload: `{ token, user, artist, label, unreadNotifications }`.

## Artists

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/artists` | — | `?q&genre&language&page&limit&sort`; public directory with label-signal counts |
| GET | `/artists/:id` | — | Profile + publicly listed submissions |
| GET | `/artists/me` | artist | Own profile + completeness % |
| PATCH | `/artists/me` | artist | Profile fields, socials, genres, languages, skills |
| POST | `/artists/me/avatar` · `/cover` | artist | multipart `image` (JPEG/PNG/WebP ≤ 5 MB) |
| POST | `/artists/me/portfolio` | artist | `{ title, url, type, description? }` |
| DELETE | `/artists/me/portfolio/:itemId` | artist | — |

## Labels

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/labels` | — | `?q&genre&labelType&verifiedOnly` |
| GET | `/labels/:id` | — | Public label profile |
| GET | `/labels/me` | label | Profile + verification state + pipeline counts |
| PATCH | `/labels/me` | label | Changing name/website **resets verification** |
| POST | `/labels/me/logo` | label | multipart `image` |
| POST | `/labels/me/verification-document` | label | multipart `document` (PDF/DOC/TXT); notifies admins |
| GET | `/labels/me/reviews` | label | `?state=shortlisted,interested` — the private shortlist, joined with submission summaries |

## Songs

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/songs/mine` | artist | Catalogue incl. open-submission status |
| POST | `/songs` | artist | `{ title, genre, language, description?, lyricsText?, credits?, collaborators?, copyright? }` |
| GET | `/songs/:id` | auth | Owner or admin get private fields; a label needs a viewable submission |
| PATCH | `/songs/:id` | artist | Metadata always editable; **declaration locked once submitted** |
| POST | `/songs/:id/audio/demo` | artist | multipart `audio` (MP3/WAV/M4A/AAC/OGG/FLAC/WebM ≤ 40 MB) + optional `durationSec` |
| POST | `/songs/:id/audio/final` | artist | Same, final master |
| POST | `/songs/:id/cover` | artist | multipart `image` |
| POST | `/songs/:id/lyrics` | artist | multipart `lyrics` attachment |
| PUT | `/songs/:id/lyrics` | artist | `{ text }` |
| DELETE | `/songs/:id` | artist | Soft delete; refused while a submission is open |

`copyright` accepts `{ isOriginal, ownsRights, containsSamples, sampleDetails?, acceptDeclaration }`.
`acceptDeclaration: true` stamps `declarationAcceptedAt` and the declaration version.

## Submissions

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/submissions` | auth | Role-aware: artist → own; label → verified discovery feed; admin → all. `?q&genre&language&category&status&sort=newest\|oldest\|trending` |
| GET | `/submissions/mine` | artist | Own history |
| POST | `/submissions` | artist | `{ songId, category, visibility: public\|labels_only\|invite_only, pitch? }` — requires audio **and** a signed declaration |
| GET | `/submissions/:id` | auth | Access-checked; a label’s first open records a view, creates a `viewed` review and moves `SUBMITTED → UNDER_REVIEW` |
| POST | `/submissions/:id/review` | verified label | `{ state: shortlisted\|rejected\|interested, rating?, note? }` |
| POST | `/submissions/:id/interest` | verified label | `{ message? }` → opens a conversation, notifies the artist, status `LABEL_INTERESTED` |
| POST | `/submissions/:id/withdraw` | artist | Refused once a label has expressed interest |
| PATCH | `/submissions/:id/status` | admin | Manual override, still bounded by the transition map |

### Status lifecycle (enforced in `services/workflow.js`)

```
DRAFT → SUBMITTED → UNDER_REVIEW → SHORTLISTED / REJECTED → LABEL_INTERESTED → NEGOTIATION → CLOSED
```

Every transition writes a `statusHistory` entry (who, role, when, note) and an `AuditLog` row, and
notifies the artist. Illegal jumps return `409` with the allowed list.

## Proposals (negotiation)

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/proposals` | verified label | Terms: `dealType license\|distribution\|collaboration\|publishing`, `royaltyPercent`, `advanceAmount`, `currency`, `territory`, `termMonths`, `exclusivity`, `notes` |
| GET | `/proposals` | participant | Artist sees received, label sees sent |
| GET | `/proposals/:id` | participant | Current terms, version history, permissions |
| POST | `/proposals/:id/counter` | either party | Records a new terms version, status `countered` |
| POST | `/proposals/:id/accept` | artist only | Creates an agreement in `pending_artist_consent` |
| POST | `/proposals/:id/decline` | either party | Submission returns to `LABEL_INTERESTED` |
| POST | `/proposals/:id/withdraw` | label | Same status handling |

## Agreements

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/agreements` | participant | Own agreements |
| GET | `/agreements/:id` | party or admin | Terms, consents, audit, `ownership` block |
| POST | `/agreements/:id/consent` | artist | `{ accept: true }` → agreement `active`, submission `CLOSED` |
| POST | `/agreements/:id/terminate` | party or admin | `{ reason? }` → `terminated`, audit entry kept |
| GET | `/agreements/:id/proposal` | party or admin | Read-only proposal snapshot |

`ownership` is immutable on every agreement:
`{ retainedByArtist: true, copyrightTransfer: false, statement }`.

## Conversations & notifications

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/conversations` | auth | Threads with unread counts |
| POST | `/conversations` | auth | `{ userId, message, subject?, submissionId? }`; reuses an existing thread |
| GET | `/conversations/:id` | participant | Messages (last 300) + linked submission |
| POST | `/conversations/:id/messages` | participant | `{ body }` |
| POST | `/conversations/:id/read` | participant | Clears unread counter |
| DELETE | `/conversations/:id` | participant | Removes thread and messages |
| GET | `/notifications` | auth | `?unread=true` |
| GET | `/notifications/unread-count` | auth | Badge value |
| POST | `/notifications/:id/read` · `/read-all` | auth | — |

## Media

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/media/avatar/:userId` | — | Public, cached 24 h |
| GET | `/media/artist/:profileId/cover` | — | Public |
| GET | `/media/label/:profileId/logo` | — | Public |
| GET | `/media/label/:profileId/verification` | admin | `no-store`, document download |
| GET | `/media/song/:songId/cover` | — | Public |
| GET | `/media/song/:songId/:kind` | auth + listen permission | `demo` or `final`; Range requests supported; counts listens at stream start |
| GET | `/media/song/:songId/lyrics` | auth + listen permission | Attachment download |

Audio URLs are never public. The media route re-checks ownership, label verification and submission
state on **every** request, so a copied URL is useless without the right session.

## Discovery (public)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/discover/songs` | Public-listed submissions only; metadata, no audio |
| GET | `/discover/stats` | Real counters: artists, labels, verified labels, songs, open submissions, top genres |
| GET | `/discover/meta` | Genres, languages, categories, public platform settings |
| GET | `/discover/artists` | Artists ranked by label signals |
| GET | `/discover/labels` | Verified labels |

## Analytics

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/analytics/artist` | artist | Totals, status counts, six-month series, per-submission rows |
| GET | `/analytics/label` | label | Reviewed/shortlisted/interested, proposals, agreements, monthly activity, genre mix, average rating |

## Reports

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/reports` | auth | `{ targetType: song\|submission\|user\|message, targetId, reason, details? }`; duplicates blocked |
| GET | `/reports/mine` | auth | Own reports |

## Admin

All routes require role `admin`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/admin/stats` | Totals, status breakdown, six-month series, genre mix, top labels, recent audit |
| GET | `/admin/users` | `?role&status&q` |
| PATCH | `/admin/users/:id` | `{ status?, role?, reason? }`; suspending bumps `tokenVersion` and blocks login |
| GET | `/admin/labels` | `?verified=true\|false&q` |
| POST | `/admin/labels/:id/verify` | `{ verified, note? }` → notifies the label |
| GET | `/admin/submissions` | `?status&q` |
| POST | `/admin/submissions/:id/moderate` | `{ action: approve\|reject, note? }` |
| GET | `/admin/reports` · PATCH `/admin/reports/:id` | Triage with resolution note |
| GET/PATCH | `/admin/settings` | Platform name, tagline, announcement, registration/discovery switches, verification requirement, submission cap |
| GET | `/admin/audit-logs` | `?action=<prefix>` |
| POST | `/admin/notifications/broadcast` | `{ title, body?, role? }` |

---

## Example: the full happy path

```bash
API=http://localhost:4000/api

# artist
ARTIST=$(curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d '{"name":"Meera Rao","email":"meera@example.com","password":"ArtistPass123","role":"artist","stageName":"Meera Rao"}')
ATOKEN=$(echo "$ARTIST" | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

SONG=$(curl -s -X POST $API/songs -H "Authorization: Bearer $ATOKEN" -H 'Content-Type: application/json' \
  -d '{"title":"Monsoon Letters","genre":"Indie","language":"Hindi"}')
SONG_ID=$(echo "$SONG" | node -pe 'JSON.parse(require("fs").readFileSync(0)).song.id')

curl -s -X POST $API/songs/$SONG_ID/audio/demo -H "Authorization: Bearer $ATOKEN" \
  -F audio=@demo.wav -F durationSec=214

curl -s -X PATCH $API/songs/$SONG_ID -H "Authorization: Bearer $ATOKEN" -H 'Content-Type: application/json' \
  -d '{"copyright":{"isOriginal":true,"ownsRights":true,"containsSamples":false,"acceptDeclaration":true}}'

curl -s -X POST $API/submissions -H "Authorization: Bearer $ATOKEN" -H 'Content-Type: application/json' \
  -d "{\"songId\":\"$SONG_ID\",\"visibility\":\"labels_only\",\"pitch\":\"Sync-friendly indie folk.\"}"

# label (must be verified by an admin before audio/proposals unlock)
curl -s -X POST $API/submissions/<id>/interest -H "Authorization: Bearer $LTOKEN" \
  -H 'Content-Type: application/json' -d '{"message":"We would like to license this."}'

curl -s -X POST $API/proposals -H "Authorization: Bearer $LTOKEN" -H 'Content-Type: application/json' \
  -d '{"submissionId":"<id>","dealType":"license","royaltyPercent":22,"advanceAmount":50000,"termMonths":24,"territory":"India"}'

# artist accepts, then signs (only then is the agreement active)
curl -s -X POST $API/proposals/<proposalId>/accept -H "Authorization: Bearer $ATOKEN"
curl -s -X POST $API/agreements/<agreementId>/consent -H "Authorization: Bearer $ATOKEN" \
  -H 'Content-Type: application/json' -d '{"accept":true}'
```
