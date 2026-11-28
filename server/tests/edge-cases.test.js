import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bootstrap,
  teardown,
  state,
  registerArtist,
  registerLabel,
  loginAdmin,
  auth,
  createSubmittedSong,
} from './helpers.js';

let adminToken;
let artistA;
let artistB;
let label;
let labelB;
let submissionId;
let songId;

async function verifyLabel(token) {
  const me = await state.request.get('/api/labels/me').set(auth(token));
  const res = await state.request
    .post(`/api/admin/labels/${me.body.profile.id}/verify`)
    .set(auth(adminToken))
    .send({ verified: true });
  assert.equal(res.status, 200);
  return me.body.profile.id;
}

before(async () => {
  await bootstrap();
  adminToken = await loginAdmin();
  artistA = await registerArtist({ stageName: 'Edge Artist A' });
  artistB = await registerArtist({ stageName: 'Edge Artist B' });
  label = await registerLabel({ labelName: 'Edge Label' });
  labelB = await registerLabel({ labelName: 'Other Edge Label' });

  const created = await createSubmittedSong(artistA.token, { title: 'Edge Submission' });
  submissionId = created.submission.id;
  songId = created.songId;
});

after(async () => {
  await teardown();
});

describe('invite-only submissions stay invitation-only', () => {
  let invitedId;

  before(async () => {
    await verifyLabel(label.token);
    const invited = await createSubmittedSong(artistB.token, {
      title: 'Hidden Invitation',
      visibility: 'invite_only',
    });
    invitedId = invited.submission.id;
  });

  it('refuses a review from a verified but uninvited label', async () => {
    const res = await state.request
      .post(`/api/submissions/${invitedId}/review`)
      .set(auth(label.token))
      .send({ state: 'shortlisted', note: 'Sneaking in' });
    assert.equal(res.status, 403);
    assert.match(res.body.error.message, /invitation-only/i);
  });

  it('refuses interest from a verified but uninvited label', async () => {
    const res = await state.request
      .post(`/api/submissions/${invitedId}/interest`)
      .set(auth(label.token))
      .send({ message: 'We would like this.' });
    assert.equal(res.status, 403);
  });

  it('refuses a proposal on a submission the label cannot see', async () => {
    const res = await state.request
      .post('/api/proposals')
      .set(auth(label.token))
      .send({ submissionId: invitedId, dealType: 'license', termMonths: 6 });
    assert.equal(res.status, 403);
  });

  it('leaves the submission untouched after the refused attempts', async () => {
    const detail = await state.request
      .get(`/api/submissions/${invitedId}`)
      .set(auth(artistB.token));
    assert.equal(detail.status, 200);
    assert.equal(detail.body.submission.status, 'SUBMITTED');
    assert.equal(detail.body.submission.stats.interests, 0);
    assert.equal(detail.body.submission.stats.shortlists, 0);
  });
});

describe('conversations cannot reference an inaccessible submission', () => {
  it('rejects a conversation opened against someone else’s submission', async () => {
    const artistAUser = await state.request.get('/api/auth/me').set(auth(artistA.token));
    const res = await state.request
      .post('/api/conversations')
      .set(auth(artistB.token))
      .send({
        userId: artistAUser.body.user.id,
        submissionId,
        message: 'Tell me about this track.',
      });
    assert.equal(res.status, 403);
  });

  it('still allows the owning artist to open a thread about their own submission', async () => {
    const labelUser = await state.request.get('/api/auth/me').set(auth(label.token));
    const res = await state.request
      .post('/api/conversations')
      .set(auth(artistA.token))
      .send({
        userId: labelUser.body.user.id,
        submissionId,
        message: 'Thanks for listening.',
      });
    assert.equal(res.status, 201);
  });
});

describe('notification ownership', () => {
  it('does not let one account mark another account’s notification read', async () => {
    const feed = await state.request.get('/api/notifications').set(auth(artistA.token));
    assert.equal(feed.status, 200);
    const notificationId = feed.body.items[0].id;

    const wrong = await state.request
      .post(`/api/notifications/${notificationId}/read`)
      .set(auth(artistB.token));
    assert.equal(wrong.status, 200);

    const stillUnread = await state.request
      .get('/api/notifications/unread-count')
      .set(auth(artistA.token));
    assert.ok(stillUnread.body.unread > 0);
  });

  it('rejects a malformed notification id without a server error', async () => {
    const res = await state.request
      .post('/api/notifications/not-an-id/read')
      .set(auth(artistA.token));
    assert.equal(res.status, 400);
  });
});

describe('reports are reporter-scoped and listable', () => {
  it('lists only the reporter’s own reports', async () => {
    await state.request
      .post('/api/reports')
      .set(auth(artistB.token))
      .send({ targetType: 'submission', targetId: submissionId, reason: 'spam' });

    const mine = await state.request.get('/api/reports/mine').set(auth(artistB.token));
    assert.equal(mine.status, 200);
    assert.ok(mine.body.items.length >= 1);
    assert.ok(mine.body.pagination.total >= 1);

    const other = await state.request.get('/api/reports/mine').set(auth(labelB.token));
    assert.equal(other.status, 200);
    assert.equal(other.body.items.length, 0);
  });
});

describe('admin query filters are validated', () => {
  it('rejects an operator object instead of passing it to the database', async () => {
    const res = await state.request
      .get('/api/admin/reports?status[$ne]=resolved')
      .set(auth(adminToken));
    assert.equal(res.status, 422);
  });

  it('rejects an unknown report status', async () => {
    const res = await state.request
      .get('/api/admin/reports?status=banana')
      .set(auth(adminToken));
    assert.equal(res.status, 422);
  });

  it('still filters by a real status', async () => {
    const res = await state.request.get('/api/admin/reports?status=open').set(auth(adminToken));
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.body.items));
  });

  it('rejects an unknown submission status filter', async () => {
    const res = await state.request
      .get('/api/admin/submissions?status[$ne]=CLOSED')
      .set(auth(adminToken));
    assert.equal(res.status, 422);
  });
});

describe('role changes keep the account usable', () => {
  it('gives a promoted artist the label profile their new role requires', async () => {
    const promoted = await registerArtist({ stageName: 'Promoted Artist' });
    const me = await state.request.get('/api/auth/me').set(auth(promoted.token));

    const change = await state.request
      .patch(`/api/admin/users/${me.body.user.id}`)
      .set(auth(adminToken))
      .send({ role: 'label' });
    assert.equal(change.status, 200);

    const labelProfile = await state.request.get('/api/labels/me').set(auth(promoted.token));
    assert.equal(labelProfile.status, 200);
    assert.equal(labelProfile.body.profile.verified, false);

    const update = await state.request
      .patch('/api/labels/me')
      .set(auth(promoted.token))
      .send({ labelName: 'Promoted Records' });
    assert.equal(update.status, 200);
    assert.equal(update.body.profile.labelName, 'Promoted Records');
  });
});

describe('analytics accuracy', () => {
  it('counts one label view per label, not one per page load', async () => {
    const created = await createSubmittedSong(artistA.token, { title: 'Viewed Once' });
    const id = created.submission.id;
    await verifyLabel(label.token);

    const first = await state.request.get(`/api/submissions/${id}`).set(auth(label.token));
    assert.equal(first.status, 200);
    const afterFirst = first.body.submission.stats.views;
    assert.equal(afterFirst, 1);

    // Reloading the page is the same label looking again, not a new view.
    await state.request.get(`/api/submissions/${id}`).set(auth(label.token));
    await state.request.get(`/api/submissions/${id}`).set(auth(label.token));

    const afterRepeats = await state.request
      .get(`/api/submissions/${id}`)
      .set(auth(artistA.token));
    assert.equal(afterRepeats.body.submission.stats.views, 1);

    // A second label opening it is a genuinely new view.
    await verifyLabel(labelB.token);
    await state.request.get(`/api/submissions/${id}`).set(auth(labelB.token));

    const afterSecond = await state.request
      .get(`/api/submissions/${id}`)
      .set(auth(artistA.token));
    assert.equal(afterSecond.body.submission.stats.views, 2);
  });

  it('does not count an admin inspection as a label view', async () => {
    const created = await createSubmittedSong(artistA.token, { title: 'Admin Peek' });
    const id = created.submission.id;

    const before = await state.request.get(`/api/submissions/${id}`).set(auth(artistA.token));
    const startViews = before.body.submission.stats.views;

    await state.request.get(`/api/submissions/${id}`).set(auth(adminToken));
    await state.request.get(`/api/submissions/${id}`).set(auth(adminToken));

    const after = await state.request.get(`/api/submissions/${id}`).set(auth(artistA.token));
    assert.equal(after.body.submission.stats.views, startViews);
  });

  it('reports the label view total the artist dashboard relies on', async () => {
    const created = await createSubmittedSong(artistA.token, { title: 'Analytics Shape' });
    await verifyLabel(label.token);
    await state.request.get(`/api/submissions/${created.submission.id}`).set(auth(label.token));

    const res = await state.request.get('/api/analytics/artist').set(auth(artistA.token));
    assert.equal(res.status, 200);
    assert.ok(res.body.totals.labelViews >= 1);
    assert.equal(typeof res.body.totals.listens, 'number');
  });
});

describe('curated featured artists', () => {
  it('returns curated entries with only the fields the platform actually holds', async () => {
    const FeaturedArtist = (await import('../src/models/FeaturedArtist.js')).default;
    await FeaturedArtist.deleteMany({});
    await FeaturedArtist.create([
      { name: 'Madhur Sharma', role: 'Singer-Songwriter', order: 0 },
      { name: 'Janmejay Tiwari', role: 'Producer & Director', order: 1 },
      {
        name: 'Next Big Sound',
        role: 'Multi-Genre Creator',
        order: 2,
        isPlaceholder: true,
      },
    ]);

    const res = await state.request.get('/api/discover/featured-artists');
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 3);

    const [first, second, third] = res.body.items;
    assert.equal(first.name, 'Madhur Sharma');
    assert.equal(first.role, 'Singer-Songwriter');
    assert.equal(second.name, 'Janmejay Tiwari');
    assert.equal(second.role, 'Producer & Director');
    assert.equal(third.name, 'Next Big Sound');
    // A layout slot is flagged, never presented as a verified real artist.
    assert.equal(third.isPlaceholder, true);

    // The endpoint must not manufacture biography or performance figures.
    const payload = JSON.stringify(res.body);
    for (const invented of ['followers', 'monthlyListeners', 'streams', 'awards', 'bio']) {
      assert.equal(payload.includes(invented), false);
    }
  });

  it('hides entries that are no longer active', async () => {
    const FeaturedArtist = (await import('../src/models/FeaturedArtist.js')).default;
    await FeaturedArtist.deleteMany({});
    await FeaturedArtist.create([
      { name: 'Visible', role: 'Artist', order: 0 },
      { name: 'Retired', role: 'Artist', order: 1, active: false },
    ]);

    const res = await state.request.get('/api/discover/featured-artists');
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.items.map((item) => item.name),
      ['Visible'],
    );
  });
});

describe('pagination and limits', () => {
  it('clamps an oversized limit instead of returning everything', async () => {
    const res = await state.request.get('/api/notifications?limit=100000').set(auth(artistA.token));
    assert.equal(res.status, 200);
    assert.ok(res.body.pagination.limit <= 100);
  });

  it('falls back to page one for nonsense paging input', async () => {
    const res = await state.request.get('/api/notifications?page=abc&limit=xyz').set(auth(artistA.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.page, 1);
    assert.ok(res.body.pagination.limit >= 1);
  });

  it('reports no more pages when the page is past the end', async () => {
    const res = await state.request.get('/api/notifications?page=99&limit=5').set(auth(artistA.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.pagination.hasMore, false);
    assert.equal(res.body.items.length, 0);
  });
});

describe('platform settings gate behaviour', () => {
  it('blocks registration when the platform pauses it, then restores', async () => {
    const off = await state.request
      .patch('/api/admin/settings')
      .set(auth(adminToken))
      .send({ allowRegistrations: false });
    assert.equal(off.status, 200);

    const blocked = await registerArtist({ stageName: 'Late Arrival' });
    assert.equal(blocked.res.status, 403);

    const on = await state.request
      .patch('/api/admin/settings')
      .set(auth(adminToken))
      .send({ allowRegistrations: true });
    assert.equal(on.status, 200);

    const allowed = await registerArtist({ stageName: 'On Time' });
    assert.equal(allowed.res.status, 201);
  });

  it('enforces the per-artist open submission cap, then restores', async () => {
    const capped = await state.request
      .patch('/api/admin/settings')
      .set(auth(adminToken))
      .send({ maxSubmissionsPerArtist: 1 });
    assert.equal(capped.status, 200);

    const fresh = await registerArtist({ stageName: 'Capped Artist' });
    const first = await createSubmittedSong(fresh.token, { title: 'First Of One' });
    assert.equal(first.submitted.status, 201);

    const marker = Math.random().toString(16).slice(2);
    const secondSong = await state.request
      .post('/api/songs')
      .set(auth(fresh.token))
      .send({ title: `Second ${marker}`, genre: 'Indie', language: 'Hindi' });

    const AudioUpload = await state.request
      .post(`/api/songs/${secondSong.body.song.id}/audio/demo`)
      .set(auth(fresh.token))
      .attach('audio', Buffer.from('ID3fakeaudio'), {
        filename: 'demo.mp3',
        contentType: 'audio/mpeg',
      });
    assert.equal(AudioUpload.status, 201);

    await state.request
      .patch(`/api/songs/${secondSong.body.song.id}`)
      .set(auth(fresh.token))
      .send({
        copyright: {
          isOriginal: true,
          ownsRights: true,
          containsSamples: false,
          acceptDeclaration: true,
        },
      });

    const second = await state.request
      .post('/api/submissions')
      .set(auth(fresh.token))
      .send({ songId: secondSong.body.song.id, category: 'Single', visibility: 'labels_only' });
    assert.equal(second.status, 409);
    assert.match(second.body.error.message, /limit/i);

    const restored = await state.request
      .patch('/api/admin/settings')
      .set(auth(adminToken))
      .send({ maxSubmissionsPerArtist: 0 });
    assert.equal(restored.status, 200);
  });
});

describe('listen counting', () => {
  it('counts a fresh stream but not a mid-file range request', async () => {
    await verifyLabel(labelB.token);
    const before = await state.request
      .get(`/api/submissions/${submissionId}`)
      .set(auth(artistA.token));
    const startListens = before.body.submission.stats.listens;

    const first = await state.request.get(`/api/media/song/${songId}/demo`).set(auth(labelB.token));
    assert.equal(first.status, 200);

    const afterFirst = await state.request
      .get(`/api/submissions/${submissionId}`)
      .set(auth(artistA.token));
    assert.equal(afterFirst.body.submission.stats.listens, startListens + 1);

    const ranged = await state.request
      .get(`/api/media/song/${songId}/demo`)
      .set(auth(labelB.token))
      .set('Range', 'bytes=512-');
    assert.ok([200, 206].includes(ranged.status));

    const afterRanged = await state.request
      .get(`/api/submissions/${submissionId}`)
      .set(auth(artistA.token));
    assert.equal(afterRanged.body.submission.stats.listens, startListens + 1);
  });
});

describe('agreement consent is single-shot', () => {
  it('refuses a second signature on an already-active agreement', async () => {
    const created = await createSubmittedSong(artistB.token, { title: 'Consent Test' });
    await verifyLabel(label.token);

    const proposal = await state.request
      .post('/api/proposals')
      .set(auth(label.token))
      .send({ submissionId: created.submission.id, dealType: 'license', termMonths: 12 });
    assert.equal(proposal.status, 201);

    const accepted = await state.request
      .post(`/api/proposals/${proposal.body.proposal.id}/accept`)
      .set(auth(artistB.token))
      .send({});
    assert.equal(accepted.status, 200);

    const signed = await state.request
      .post(`/api/agreements/${accepted.body.agreementId}/consent`)
      .set(auth(artistB.token))
      .send({ accept: true });
    assert.equal(signed.status, 200);
    assert.equal(signed.body.agreement.status, 'active');

    const again = await state.request
      .post(`/api/agreements/${accepted.body.agreementId}/consent`)
      .set(auth(artistB.token))
      .send({ accept: true });
    assert.equal(again.status, 409);
  });
});
