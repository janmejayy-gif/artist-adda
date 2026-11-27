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

let artistA;
let artistB;
let label;
let adminToken;
let submissionId;
let songId;

before(async () => {
  await bootstrap();
  artistA = await registerArtist({ stageName: 'Artist A' });
  artistB = await registerArtist({ stageName: 'Artist B' });
  label = await registerLabel();
  adminToken = await loginAdmin();

  const created = await createSubmittedSong(artistA.token, { title: 'Private Draft' });
  submissionId = created.submission.id;
  songId = created.songId;
});

after(async () => {
  await teardown();
});

describe('role separation', () => {
  it('blocks an artist from label-only endpoints', async () => {
    const profile = await state.request
      .get('/api/labels/me')
      .set(auth(artistA.token));
    assert.equal(profile.status, 403);

    const review = await state.request
      .post(`/api/submissions/${submissionId}/review`)
      .set(auth(artistA.token))
      .send({ state: 'shortlisted' });
    assert.equal(review.status, 403);

    const proposal = await state.request
      .post('/api/proposals')
      .set(auth(artistA.token))
      .send({ submissionId, dealType: 'license' });
    assert.equal(proposal.status, 403);
  });

  it('blocks a label from artist-only endpoints', async () => {
    const song = await state.request
      .post('/api/songs')
      .set(auth(label.token))
      .send({ title: 'Label Song', genre: 'Indie', language: 'Hindi' });
    assert.equal(song.status, 403);

    const submission = await state.request
      .post('/api/submissions')
      .set(auth(label.token))
      .send({ songId });
    assert.equal(submission.status, 403);
  });

  it('blocks non-admins from the admin surface', async () => {
    for (const path of ['/api/admin/stats', '/api/admin/users', '/api/admin/audit-logs']) {
      const res = await state.request.get(path).set(auth(artistA.token));
      assert.equal(res.status, 403, `${path} should be admin-only`);
    }
    const settings = await state.request
      .patch('/api/admin/settings')
      .set(auth(label.token))
      .send({ allowRegistrations: false });
    assert.equal(settings.status, 403);
  });

  it('rejects requests with no token', async () => {
    const res = await state.request.get('/api/songs/mine');
    assert.equal(res.status, 401);
  });

  it('rejects a malformed token', async () => {
    const res = await state.request.get('/api/auth/me').set(auth('not-a-real-token'));
    assert.equal(res.status, 401);
  });
});

describe('cross-account isolation', () => {
  it('stops another artist from reading the song', async () => {
    const res = await state.request.get(`/api/songs/${songId}`).set(auth(artistB.token));
    assert.equal(res.status, 404);
  });

  it('stops another artist from editing the song', async () => {
    const res = await state.request
      .patch(`/api/songs/${songId}`)
      .set(auth(artistB.token))
      .send({ title: 'Hijacked' });
    assert.equal(res.status, 404);
  });

  it('stops another artist from viewing the submission', async () => {
    const res = await state.request
      .get(`/api/submissions/${submissionId}`)
      .set(auth(artistB.token));
    assert.equal(res.status, 403);
  });

  it('stops another artist from withdrawing the submission', async () => {
    const res = await state.request
      .post(`/api/submissions/${submissionId}/withdraw`)
      .set(auth(artistB.token));
    assert.equal(res.status, 404);
  });
});

describe('audio and discovery permissions', () => {
  it('refuses anonymous audio access', async () => {
    const res = await state.request.get(`/api/media/song/${songId}/demo`);
    assert.equal(res.status, 401);
  });

  it('refuses anonymous access to a labels-only submission', async () => {
    const res = await state.request.get('/api/submissions');
    assert.equal(res.status, 401);
  });

  it('keeps an unverified label from audio and reviews', async () => {
    const audio = await state.request.get(`/api/media/song/${songId}/demo`).set(auth(label.token));
    assert.equal(audio.status, 403);

    const review = await state.request
      .post(`/api/submissions/${submissionId}/review`)
      .set(auth(label.token))
      .send({ state: 'interested' });
    assert.equal(review.status, 403);

    const proposal = await state.request
      .post('/api/proposals')
      .set(auth(label.token))
      .send({ submissionId, dealType: 'license', termMonths: 6 });
    assert.equal(proposal.status, 403);
  });

  it('hides invite-only submissions from verified but unrelated labels', async () => {
    const invited = await createSubmittedSong(artistA.token, {
      title: 'Invitation Only',
      visibility: 'invite_only',
    });
    const labelProfile = await state.request.get('/api/labels/me').set(auth(label.token));
    await state.request
      .post(`/api/admin/labels/${labelProfile.body.profile.id}/verify`)
      .set(auth(adminToken))
      .send({ verified: true });

    const res = await state.request
      .get(`/api/submissions/${invited.submission.id}`)
      .set(auth(label.token));
    assert.equal(res.status, 403);
    assert.match(res.body.error.message, /invitation-only/i);
  });

  it('never exposes a stored file path in any payload', async () => {
    const res = await state.request.get(`/api/submissions/${submissionId}`).set(auth(artistA.token));
    const serialized = JSON.stringify(res.body);
    assert.equal(serialized.includes('uploads/'), false);
    assert.equal(serialized.includes('passwordHash'), false);
  });
});

describe('credential hardening', () => {
  it('invalidates existing sessions after a password change', async () => {
    const user = await registerArtist({ email: `rotate-${Date.now()}@test.local` });
    const change = await state.request
      .post('/api/auth/change-password')
      .set(auth(user.token))
      .send({ currentPassword: user.payload.password, newPassword: 'RotatedPass123' });
    assert.equal(change.status, 200);
    assert.ok(change.body.token);

    const old = await state.request.get('/api/auth/me').set(auth(user.token));
    assert.equal(old.status, 401);

    const fresh = await state.request.get('/api/auth/me').set(auth(change.body.token));
    assert.equal(fresh.status, 200);
  });

  it('requires the current password to change it', async () => {
    const res = await state.request
      .post('/api/auth/change-password')
      .set(auth(artistA.token))
      .send({ currentPassword: 'WrongPass123', newPassword: 'AnotherPass123' });
    assert.equal(res.status, 400);
  });
});

describe('abuse reporting', () => {
  it('accepts a report and blocks duplicates', async () => {
    const first = await state.request
      .post('/api/reports')
      .set(auth(artistB.token))
      .send({
        targetType: 'submission',
        targetId: submissionId,
        reason: 'copyright',
        details: 'This melody matches an unreleased track.',
      });
    assert.equal(first.status, 201);

    const second = await state.request
      .post('/api/reports')
      .set(auth(artistB.token))
      .send({ targetType: 'submission', targetId: submissionId, reason: 'copyright' });
    assert.equal(second.status, 400);
  });

  it('validates report targets', async () => {
    const res = await state.request
      .post('/api/reports')
      .set(auth(artistB.token))
      .send({ targetType: 'submission', targetId: '000000000000000000000000', reason: 'spam' });
    assert.equal(res.status, 404);
  });

  it('lets an admin resolve the report', async () => {
    const list = await state.request.get('/api/admin/reports?status=open').set(auth(adminToken));
    assert.ok(list.body.items.length >= 1);
    const reportId = list.body.items[0].id;
    const res = await state.request
      .patch(`/api/admin/reports/${reportId}`)
      .set(auth(adminToken))
      .send({ status: 'resolved', resolutionNote: 'Rights confirmed with the artist.' });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'resolved');
  });
});

describe('input safety', () => {
  it('escapes regex metacharacters in search', async () => {
    const res = await state.request.get('/api/artists?q=' + encodeURIComponent('.*('));
    assert.equal(res.status, 200);
  });

  it('rejects an oversized JSON body', async () => {
    const res = await state.request
      .post('/api/songs')
      .set(auth(artistA.token))
      .send({ title: 'x'.repeat(2_000_000), genre: 'Indie', language: 'Hindi' });
    assert.ok([413, 422].includes(res.status));
  });

  it('rejects invalid identifiers before hitting the database', async () => {
    const res = await state.request
      .get('/api/submissions/not-an-id')
      .set(auth(artistA.token));
    assert.equal(res.status, 422);
  });

  it('returns a structured error for an unknown enum value', async () => {
    const res = await state.request
      .post('/api/songs')
      .set(auth(artistA.token))
      .send({ title: 'Genre Test', genre: 'Polka', language: 'Hindi' });
    assert.equal(res.status, 422);
    assert.ok(res.body.error.details.some((detail) => detail.field === 'genre'));
  });
});
