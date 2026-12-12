import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createAuthOtpHandler} from '../lib/service.mjs';

const token = 't'.repeat(80);
const email = 'verified-inbox@example.test';
const uid = 'facebook-test-user';

function setup(t, provider = 'facebook.com') {
  const store = new Map();
  const mails = [];
  const user = {
    uid, email, emailVerified: false, disabled: false,
    providerData: [{providerId: provider, email}],
  };
  const claims = {uid, email, firebase: {sign_in_provider: provider}};
  let firebaseActionCount = 0;
  const ref = path => ({path, set: async data => store.set(path, data)});
  const handler = createAuthOtpHandler({
    db: {
      doc: ref,
      runTransaction: async fn => fn({
        get: async doc => ({exists: store.has(doc.path), data: () => store.get(doc.path)}),
        set: (doc, data) => store.set(doc.path, data),
        update: (doc, data) => store.set(doc.path, {...store.get(doc.path), ...data}),
      }),
    },
    auth: {
      verifyIdToken: async (input, checkRevoked) => {
        assert.equal(input, token);
        assert.equal(checkRevoked, true);
        return claims;
      },
      getUser: async id => {assert.equal(id, uid); return user;},
      getUserByEmail: async address => {assert.equal(address, user.email); return user;},
      generateEmailVerificationLink: async address => {
        assert.equal(address, user.email);
        return 'https://heytripmate.me/__/auth/action?mode=verifyEmail&oobCode=fixture&apiKey=fixture';
      },
    },
    secret: 'local-facebook-otp-test-key-only!!',
    emulatorMode: false,
    sendMail: async message => mails.push(message),
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url.origin, 'https://identitytoolkit.googleapis.com');
    assert.equal(url.pathname, '/v1/accounts:update');
    assert.deepEqual(JSON.parse(options.body), {oobCode: 'fixture'});
    firebaseActionCount++;
    user.emailVerified = true;
    return Response.json({localId: uid, emailVerified: true});
  });
  async function request(action, body = {}) {
    const result = {};
    const response = {
      status(code) {result.http = code; return this;},
      set() {return this;},
      send(payload) {result.body = JSON.parse(payload);},
    };
    await handler({
      path: '/otp/' + action, body, method: 'POST',
      get: name => name === 'authorization' ? 'Bearer ' + token :
        name === 'x-vercel-forwarded-for' ? '192.0.2.45' : undefined,
    }, response);
    return result;
  }
  return {claims, user, request, mails, store, actionCount: () => firebaseActionCount};
}

test('Facebook OTP reaches the provider email and verifies through Firebase once', async t => {
  const qa = setup(t);
  const issued = await qa.request('request-verification', {locale: 'vi', email: 'ignored@example.test'});
  assert.equal(issued.http, 200);
  assert.equal(issued.body.status, 'sent');
  assert.equal(qa.mails[0].to, email);
  assert.equal(qa.mails[0].locale, 'vi');
  const code = qa.mails[0].code;
  const wrong = code === '000000' ? '000001' : '000000';
  assert.equal((await qa.request('verify-email', {code: wrong})).body.code, 'otp-invalid');
  assert.equal(qa.actionCount(), 0);
  assert.equal((await qa.request('verify-email', {code})).body.status, 'verified');
  assert.equal((await qa.request('verify-email', {code})).body.status, 'verified');
  assert.equal(qa.actionCount(), 1);
});

test('a Facebook session cannot send a code to an email missing from its linked profile', async t => {
  const qa = setup(t);
  qa.user.providerData[0].email = undefined;
  assert.equal((await qa.request('request-verification')).body.code, 'sign-in-required');
  assert.equal(qa.mails.length, 0);
});

test('a challenge cannot verify a different current email after an account change', async t => {
  const qa = setup(t);
  await qa.request('request-verification');
  const next = 'changed-inbox@example.test';
  qa.user.email = qa.user.providerData[0].email = qa.claims.email = next;
  assert.equal((await qa.request('verify-email', {code: qa.mails[0].code})).body.code, 'otp-invalid');
  assert.equal(qa.actionCount(), 0);
});

test('Facebook-only accounts are not offered password reset OTPs', async t => {
  const qa = setup(t);
  const answer = await qa.request('request-password-reset', {email});
  assert.equal(answer.http, 200);
  assert.equal(answer.body.status, 'sent');
  assert.equal(qa.mails.length, 0);
});

test('password account verification still works', async t => {
  const qa = setup(t, 'password');
  await qa.request('request-verification');
  assert.equal((await qa.request('verify-email', {code: qa.mails[0].code})).body.status, 'verified');
});

test('public data deletion queues one request only after verifying the account inbox', async t => {
  const qa = setup(t);
  assert.equal((await qa.request('request-data-deletion', {email})).body.status, 'sent');
  assert.equal(qa.mails[0].purpose, 'data_deletion');
  const code = qa.mails[0].code;
  const wrong = code === '000000' ? '000001' : '000000';
  assert.equal((await qa.request('confirm-data-deletion', {email, code: wrong})).body.code, 'otp-invalid');
  const path = `accountDeletionRequests/${uid}`;
  assert.equal(qa.store.has(path), false);
  assert.equal((await qa.request('confirm-data-deletion', {email, code})).body.status, 'requested');
  assert.equal(qa.store.get(path).status, 'requested');
  assert.equal((await qa.request('confirm-data-deletion', {email, code})).body.code, 'otp-invalid');
});
