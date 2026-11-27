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
  audioBuffer,
  createSubmittedSong,
} from './helpers.js';

let artistToken;
let labelToken;
let adminToken;
let labelProfileId;
let submissionId;
let songId;

before(async () => {
  await bootstrap();
});

after(async () => {
  await teardown();
});

describe('health and metadata', () => {
  it('reports healthy with a database connection', async () => {
    const res = await state.request.get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.database, 'connected');
  });

  it('exposes the platform vocabulary without authentication', async () => {
    const res = await state.request.get('/api/discover/meta');
    assert.equal(res.status, 200);
    assert.ok(res.body.genres.includes('Indie'));
    assert.ok(res.body.languages.includes('Hindi'));
    assert.equal(res.body.platform.requireLabelVerification, true);
  });

  it('returns 404 with a machine-readable code for unknown routes', async () => {
    const res = await state.request.get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'NO_ROUTE');
  });
});

describe('authentication', () => {
  it('registers an artist and returns a session', async () => {
    const { res, token } = await registerArtist();
    assert.equal(res.status, 201);
    assert.ok(token);
    assert.equal(res.body.user.role, 'artist');
    assert.equal(res.body.artist.stageName, 'Test Artist');
    assert.equal(res.body.user.passwordHash, undefined);
    artistToken = token;
  });

  it('rejects a duplicate email with a field-level message', async () => {
    const email = `dupe-${Date.now()}@test.local`;
    const first = await state.request.post('/api/auth/register').send({
      name: 'Dupe One',
      email,
      password: 'Password123',
      role: 'artist',
      stageName: 'Dupe One',
    });
    assert.equal(first.status, 201);

    const second = await state.request.post('/api/auth/register').send({
      name: 'Dupe Two',
      email,
      password: 'Password123',
      role: 'artist',
      stageName: 'Dupe Two',
    });
    assert.equal(second.status, 400);
    assert.equal(second.body.error.details[0].field, 'email');
  });

  it('rejects weak passwords', async () => {
    const res = await state.request.post('/api/auth/register').send({
      name: 'Weak',
      email: `weak-${Date.now()}@test.local`,
      password: 'short',
      role: 'artist',
      stageName: 'Weak',
    });
    assert.equal(res.status, 422);
  });

  it('rejects a wrong password', async () => {
    const { payload } = await registerArtist();
    const res = await state.request
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'WrongPassword1' });
    assert.equal(res.status, 401);
  });

  it('returns the current session from /me', async () => {
    const res = await state.request.get('/api/auth/me').set(auth(artistToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'artist');
    assert.ok(res.body.token);
  });

  it('refuses unauthenticated access to /me', async () => {
    const res = await state.request.get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('registers a label that starts unverified', async () => {
    const { res, token } = await registerLabel();
    assert.equal(res.status, 201);
    assert.equal(res.body.label.verified, false);
    labelToken = token;
    labelProfileId = res.body.label.id;
  });
});

describe('artist profile', () => {
  it('updates the profile and reports completeness', async () => {
    const res = await state.request
      .patch('/api/artists/me')
      .set(auth(artistToken))
      .send({
        bio: 'Independent songwriter from Pune writing in Hindi and English.',
        genres: ['Indie', 'Folk'],
        languages: ['Hindi', 'English'],
        city: 'Pune',
        country: 'India',
        socials: { instagram: 'https://instagram.com/example' },
      });
    assert.equal(res.status, 200);
    assert.equal(res.body.profile.city, 'Pune');
    assert.ok(res.body.completeness > 0);
  });

  it('validates social links', async () => {
    const res = await state.request
      .patch('/api/artists/me')
      .set(auth(artistToken))
      .send({ socials: { instagram: 'not-a-url' } });
    assert.equal(res.status, 422);
  });

  it('adds and removes a portfolio item', async () => {
    const added = await state.request
      .post('/api/artists/me/portfolio')
      .set(auth(artistToken))
      .send({ title: 'Live at Pune', url: 'https://youtube.com/watch?v=abc', type: 'live' });
    assert.equal(added.status, 201);
    const itemId = added.body.profile.portfolio[0].id;

    const removed = await state.request
      .delete(`/api/artists/me/portfolio/${itemId}`)
      .set(auth(artistToken));
    assert.equal(removed.status, 200);
    assert.equal(removed.body.profile.portfolio.length, 0);
  });

  it('lists artists publicly without leaking emails', async () => {
    const res = await state.request.get('/api/artists');
    assert.equal(res.status, 200);
    assert.ok(res.body.items.length >= 1);
    assert.equal(res.body.items[0].user.email, undefined);
  });
});

describe('song creation and guard rails', () => {
  it('blocks submission before audio and declaration exist', async () => {
    const created = await state.request.post('/api/songs').set(auth(artistToken)).send({
      title: 'Premature Submit',
      genre: 'Indie',
      language: 'Hindi',
    });
    assert.equal(created.status, 201);
    const id = created.body.song.id;

    const res = await state.request
      .post('/api/submissions')
      .set(auth(artistToken))
      .send({ songId: id });
    assert.equal(res.status, 400);
    assert.match(res.body.error.message, /audio/i);
  });

  it('rejects an unsupported audio type', async () => {
    const created = await state.request.post('/api/songs').set(auth(artistToken)).send({
      title: 'Bad Upload',
      genre: 'Indie',
      language: 'Hindi',
    });
    const res = await state.request
      .post(`/api/songs/${created.body.song.id}/audio/demo`)
      .set(auth(artistToken))
      .attach('audio', Buffer.from('not audio'), {
        filename: 'malware.exe',
        contentType: 'application/x-msdownload',
      });
    assert.equal(res.status, 422);
    assert.match(res.body.error.message, /Unsupported file type/);
  });

  it('stores the declaration and locks it during review', async () => {
    const { songId: id } = await createSubmittedSong(artistToken, { title: 'Locked Declaration' });
    const res = await state.request
      .patch(`/api/songs/${id}`)
      .set(auth(artistToken))
      .send({ copyright: { isOriginal: false, ownsRights: false } });
    assert.equal(res.status, 409);
  });
});

describe('submission lifecycle', () => {
  it('submits a song with audio and declaration', async () => {
    const result = await createSubmittedSong(artistToken, { title: 'Monsoon Letters' });
    assert.equal(result.submitted.status, 201);
    assert.equal(result.submission.status, 'SUBMITTED');
    assert.equal(result.submission.title, 'Monsoon Letters');
    assert.ok(result.submission.statusHistory.length >= 1);
    submissionId = result.submission.id;
    songId = result.songId;
  });

  it('prevents a second open submission for the same song', async () => {
    const res = await state.request
      .post('/api/submissions')
      .set(auth(artistToken))
      .send({ songId });
    assert.equal(res.status, 409);
  });

  it('keeps a labels-only submission out of public discovery', async () => {
    const res = await state.request.get('/api/discover/songs');
    assert.equal(res.status, 200);
    assert.equal(
      res.body.items.some((item) => item.id === submissionId),
      false,
    );
  });

  it('shows the submission to a label but blocks audio until verified', async () => {
    const list = await state.request.get('/api/submissions').set(auth(labelToken));
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.canListen, false);
    assert.ok(list.body.items.some((item) => item.id === submissionId));

    const audio = await state.request
      .get(`/api/media/song/${songId}/demo`)
      .set(auth(labelToken));
    assert.equal(audio.status, 403);
  });

  it('verifies the label through the admin API', async () => {
    adminToken = await loginAdmin();
    const res = await state.request
      .post(`/api/admin/labels/${labelProfileId}/verify`)
      .set(auth(adminToken))
      .send({ verified: true, note: 'Paperwork checked.' });
    assert.equal(res.status, 200);
    assert.equal(res.body.profile.verified, true);
  });

  it('streams audio to the verified label and starts the review', async () => {
    const detail = await state.request
      .get(`/api/submissions/${submissionId}`)
      .set(auth(labelToken));
    assert.equal(detail.status, 200);
    assert.equal(detail.body.permissions.canListen, true);
    assert.equal(detail.body.submission.status, 'UNDER_REVIEW');
    assert.equal(detail.body.permissions.canReview, true);
    assert.ok(detail.body.submission.song.lyricsText.includes('La la la'));

    const audio = await state.request
      .get(`/api/media/song/${songId}/demo`)
      .set(auth(labelToken));
    assert.equal(audio.status, 200);
    assert.match(audio.headers['content-type'], /audio\/mpeg/);
    assert.equal(audio.headers['x-robots-tag'], 'noindex');
  });

  it('shortlists the submission', async () => {
    const res = await state.request
      .post(`/api/submissions/${submissionId}/review`)
      .set(auth(labelToken))
      .send({ state: 'shortlisted', rating: 4, note: 'Strong vocal, needs a mix pass.' });
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'SHORTLISTED');
  });

  it('lets the artist see the shortlist but not the private note', async () => {
    const res = await state.request.get(`/api/submissions/${submissionId}`).set(auth(artistToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.submission.stats.shortlists, 1);
    const labelReview = res.body.reviews[0];
    assert.equal(labelReview.note, '');
  });

  it('records interest and opens a conversation', async () => {
    const res = await state.request
      .post(`/api/submissions/${submissionId}/interest`)
      .set(auth(labelToken))
      .send({ message: 'We would love to license this for a compilation.' });
    assert.equal(res.status, 201);
    assert.ok(res.body.conversationId);

    const detail = await state.request.get(`/api/submissions/${submissionId}`).set(auth(artistToken));
    assert.equal(detail.body.submission.status, 'LABEL_INTERESTED');
    assert.equal(detail.body.permissions.canWithdraw, false);
  });

  it('blocks withdrawal once a label is interested', async () => {
    const res = await state.request
      .post(`/api/submissions/${submissionId}/withdraw`)
      .set(auth(artistToken));
    assert.equal(res.status, 409);
  });

  it('rejects an illegal status jump', async () => {
    const res = await state.request
      .patch(`/api/submissions/${submissionId}/status`)
      .set(auth(adminToken))
      .send({ status: 'DRAFT' });
    assert.equal(res.status, 409);
    assert.ok(res.body.error.details.allowed.length > 0);
  });
});

describe('messaging and notifications', () => {
  it('lists the conversation for both parties', async () => {
    const labelList = await state.request.get('/api/conversations').set(auth(labelToken));
    assert.equal(labelList.status, 200);
    assert.ok(labelList.body.items.length >= 1);
    assert.ok(labelList.body.unread >= 0);

    const conversationId = labelList.body.items[0].id;
    const artistList = await state.request.get('/api/conversations').set(auth(artistToken));
    assert.ok(artistList.body.items.some((item) => item.id === conversationId));
  });

  it('lets the artist reply and marks it read for the label', async () => {
    const list = await state.request.get('/api/conversations').set(auth(artistToken));
    const conversationId = list.body.items[0].id;

    const sent = await state.request
      .post(`/api/conversations/${conversationId}/messages`)
      .set(auth(artistToken))
      .send({ body: 'Thanks — what advance range did you have in mind?' });
    assert.equal(sent.status, 201);
    assert.equal(sent.body.message.mine, true);

    const read = await state.request
      .post(`/api/conversations/${conversationId}/read`)
      .set(auth(labelToken));
    assert.equal(read.status, 200);

    const thread = await state.request
      .get(`/api/conversations/${conversationId}`)
      .set(auth(labelToken));
    assert.equal(thread.status, 200);
    assert.ok(thread.body.messages.length >= 2);
    assert.equal(thread.body.conversation.unread, 0);
  });

  it('delivers notifications to the artist', async () => {
    const res = await state.request.get('/api/notifications').set(auth(artistToken));
    assert.equal(res.status, 200);
    assert.ok(res.body.items.length >= 1);
    assert.ok(res.body.unread >= 1);

    const readAll = await state.request.post('/api/notifications/read-all').set(auth(artistToken));
    assert.equal(readAll.status, 200);
    assert.equal(readAll.body.unread, 0);
  });
});

describe('label review pipeline', () => {
  it('returns the label\'s own reviews with submission summaries', async () => {
    const res = await state.request
      .get('/api/labels/me/reviews?state=interested')
      .set(auth(labelToken));
    assert.equal(res.status, 200);
    assert.ok(res.body.items.length >= 1);
    const [item] = res.body.items;
    assert.equal(item.review.state, 'interested');
    assert.equal(item.submission.title, 'Monsoon Letters');
    assert.equal(item.submission.song, undefined);
  });

  it('keeps one label\'s shortlist private from another label', async () => {
    const other = await registerLabel({ labelName: 'Other Label' });
    const res = await state.request.get('/api/labels/me/reviews').set(auth(other.token));
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 0);
  });
});

describe('proposal to agreement', () => {
  let proposalId;
  let agreementId;

  it('creates a proposal and moves the submission to negotiation', async () => {
    const res = await state.request
      .post('/api/proposals')
      .set(auth(labelToken))
      .send({
        submissionId,
        dealType: 'license',
        royaltyPercent: 22,
        advanceAmount: 50000,
        currency: 'INR',
        territory: 'India',
        termMonths: 24,
        exclusivity: false,
        notes: 'Non-exclusive sync + streaming licence.',
      });
    assert.equal(res.status, 201);
    assert.equal(res.body.proposal.status, 'proposed');
    assert.equal(res.body.proposal.songTitle, 'Monsoon Letters');
    proposalId = res.body.proposal.id;

    const detail = await state.request.get(`/api/submissions/${submissionId}`).set(auth(artistToken));
    assert.equal(detail.body.submission.status, 'NEGOTIATION');
  });

  it('allows a counter-offer with revised terms', async () => {
    const res = await state.request
      .post(`/api/proposals/${proposalId}/counter`)
      .set(auth(artistToken))
      .send({ royaltyPercent: 30, termMonths: 12, note: 'Shorter term, higher royalty.' });
    assert.equal(res.status, 200);
    assert.equal(res.body.proposal.terms.royaltyPercent, 30);
    assert.equal(res.body.proposal.terms.termMonths, 12);
    assert.equal(res.body.proposal.terms.dealType, 'license');
    assert.equal(res.body.proposal.versions.length, 2);
  });

  it('accepts the proposal and creates a pending agreement', async () => {
    const res = await state.request
      .post(`/api/proposals/${proposalId}/accept`)
      .set(auth(artistToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.proposal.status, 'accepted');
    agreementId = res.body.agreementId;
    assert.ok(agreementId);
  });

  it('never transfers copyright in the agreement record', async () => {
    const res = await state.request.get(`/api/agreements/${agreementId}`).set(auth(artistToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.agreement.ownership.retainedByArtist, true);
    assert.equal(res.body.agreement.ownership.copyrightTransfer, false);
    assert.equal(res.body.agreement.status, 'pending_artist_consent');
    assert.equal(res.body.permissions.canSign, true);
  });

  it('activates on artist consent and closes the submission', async () => {
    const res = await state.request
      .post(`/api/agreements/${agreementId}/consent`)
      .set(auth(artistToken))
      .send({ accept: true });
    assert.equal(res.status, 200);
    assert.equal(res.body.agreement.status, 'active');
    assert.ok(res.body.agreement.consents.artist.at);
    assert.ok(res.body.agreement.effectiveAt);

    const detail = await state.request.get(`/api/submissions/${submissionId}`).set(auth(artistToken));
    assert.equal(detail.body.submission.status, 'CLOSED');
    assert.equal(detail.body.submission.closedReason, 'Agreement signed');
  });

  it('blocks a second agreement for the same submission', async () => {
    const res = await state.request
      .post('/api/proposals')
      .set(auth(labelToken))
      .send({ submissionId, dealType: 'distribution', royaltyPercent: 50, termMonths: 6 });
    assert.ok([409, 400].includes(res.status));
  });

  it('records the ownership statement in the audit trail', async () => {
    const res = await state.request.get(`/api/agreements/${agreementId}`).set(auth(labelToken));
    assert.equal(res.status, 200);
    const actions = res.body.agreement.audit.map((entry) => entry.action);
    assert.ok(actions.includes('agreement.signed'));
  });
});

describe('analytics', () => {
  it('gives the artist real submission metrics', async () => {
    const res = await state.request.get('/api/analytics/artist').set(auth(artistToken));
    assert.equal(res.status, 200);
    assert.ok(res.body.totals.labelViews >= 1);
    assert.equal(typeof res.body.statusCounts.CLOSED, 'number');
  });

  it('gives the label its review pipeline', async () => {
    const res = await state.request.get('/api/analytics/label').set(auth(labelToken));
    assert.equal(res.status, 200);
    assert.ok(res.body.totals.reviewed >= 1);
    assert.ok(res.body.genreInterest.length >= 1);
  });
});

describe('admin module', () => {
  it('returns platform statistics computed from the database', async () => {
    const res = await state.request.get('/api/admin/stats').set(auth(adminToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.totals.artists >= 1, true);
    assert.equal(res.body.totals.labels >= 1, true);
    assert.ok(res.body.statusBreakdown.CLOSED >= 1);
    assert.ok(Array.isArray(res.body.recentAudit));
  });

  it('lists users with profile detail', async () => {
    const res = await state.request.get('/api/admin/users?role=artist').set(auth(adminToken));
    assert.equal(res.status, 200);
    assert.ok(res.body.items.every((user) => user.role === 'artist'));
    assert.ok(res.body.items[0].email);
  });

  it('suspends a user and invalidates their session', async () => {
    const artist = await registerArtist({ email: `suspend-${Date.now()}@test.local` });
    const users = await state.request
      .get(`/api/admin/users?q=${encodeURIComponent(artist.payload.email)}`)
      .set(auth(adminToken));
    const userId = users.body.items[0].id;

    const res = await state.request
      .patch(`/api/admin/users/${userId}`)
      .set(auth(adminToken))
      .send({ status: 'suspended', reason: 'Test suspension' });
    assert.equal(res.status, 200);

    const blocked = await state.request.get('/api/auth/me').set(auth(artist.token));
    assert.equal(blocked.status, 403);

    const login = await state.request
      .post('/api/auth/login')
      .send({ email: artist.payload.email, password: artist.payload.password });
    assert.equal(login.status, 403);
  });

  it('refuses an admin suspending themselves', async () => {
    const me = await state.request.get('/api/auth/me').set(auth(adminToken));
    const res = await state.request
      .patch(`/api/admin/users/${me.body.user.id}`)
      .set(auth(adminToken))
      .send({ status: 'suspended' });
    assert.equal(res.status, 400);
  });

  it('updates platform settings so they reach the public API', async () => {
    const res = await state.request
      .patch('/api/admin/settings')
      .set(auth(adminToken))
      .send({ announcement: 'Submissions close for the holidays on 24 December.' });
    assert.equal(res.status, 200);
    assert.equal(res.body.settings.announcement.includes('24 December'), true);

    const meta = await state.request.get('/api/discover/meta');
    assert.equal(meta.body.platform.announcement.includes('24 December'), true);
  });

  it('records admin actions in the audit log', async () => {
    const res = await state.request.get('/api/admin/audit-logs').set(auth(adminToken));
    assert.equal(res.status, 200);
    const actions = res.body.items.map((item) => item.action);
    assert.ok(actions.includes('admin.label.verified'));
    assert.ok(actions.includes('admin.user.updated'));
  });

  it('broadcasts an announcement to active users', async () => {
    const res = await state.request
      .post('/api/admin/notifications/broadcast')
      .set(auth(adminToken))
      .send({ title: 'Platform maintenance', body: 'Sunday 02:00–03:00 IST.', role: 'artist' });
    assert.equal(res.status, 201);
    assert.ok(res.body.sent >= 1);
  });
});
