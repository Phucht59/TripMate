import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { getFirebaseAdmin, usesFirebaseEmulators } from '../services/api/lib/firebase-admin.mjs';
import { seedVisualFixtures } from './seed-beta2-visual-fixtures.mjs';

assert(usesFirebaseEmulators() && process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation', 'Use the local TripMate Auth and Firestore emulators.');
await import('../services/api/stage-vercel-workers.mjs');
const { createAuthority } = await import('../services/api/index.ts');
const { auth, db } = getFirebaseAdmin();
const app = createAuthority();
const password = process.env.TRIPMATE_AUDIT_EXISTING_PASSWORD ?? randomBytes(15).toString('base64url');
const marker = db.doc('beta2Demo/seed');
const operation = tag => createHash('sha256').update(`beta2-demo:${tag}`).digest('hex').slice(0, 20);

async function demoActor(role, displayName) {
  const uid = `beta2-demo-${role}`;
  const email = `${role}@tripmate.example.test`;
  const profile = { handle: `demo-${role}`, displayName, tastes: ['Văn hóa', 'Cà phê', 'Thiên nhiên'] };
  try {
    const existing = await auth.getUser(uid);
    assert.equal(existing.email, email);
    if (!process.env.TRIPMATE_AUDIT_EXISTING_PASSWORD) await auth.updateUser(uid, { password, emailVerified: true });
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    await auth.createUser({ uid, email, password, emailVerified: true });
  }
  await db.doc(`members/${uid}`).set({ enabled: true, status: 'active' });
  const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=emulator-only`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  assert(response.ok, `Emulator sign-in failed for ${role}.`);
  const { idToken } = await response.json();
  const call = async (path, body, method = body ? 'POST' : 'GET') => {
    const result = await app.request(path, {
      method, headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    });
    const data = await result.json();
    assert(result.ok, `${role} ${method} ${path} failed (${result.status}) ${JSON.stringify(data)}`);
    return data;
  };
  await call('/v1/account/onboarding', profile);
  return { uid, email, handle: profile.handle, call };
}

const [owner, companion, viewer] = await Promise.all([
  demoActor('owner', 'Linh Nguyễn'), demoActor('companion', 'Minh Trần'), demoActor('viewer', 'An Phạm'),
]);
const unverifiedEmail = 'unverified@tripmate.example.test';
const priorUnverified = await auth.getUserByEmail(unverifiedEmail).catch(error => {
  if (error.code !== 'auth/user-not-found') throw error;
  return null;
});
if (!priorUnverified) await auth.createUser({ email: unverifiedEmail, password, emailVerified: false });
else if (!process.env.TRIPMATE_AUDIT_EXISTING_PASSWORD) await auth.updateUser(priorUnverified.uid, { password, emailVerified: false });

const offset = days => new Date(Date.now() + (7 + days * 24) * 3600_000).toISOString().slice(0, 10);
const experienceMonth = offset(-20).slice(0, 7);

async function grant(tripId, recipient, role) {
  const { id } = await owner.call(`/v1/trips/${tripId}/invites`, { operationId: operation(`grant-${role}`), handle: recipient.handle, role });
  await recipient.call(`/v1/invites/${id}/accept`, {});
}

async function seed() {
  const startDate = offset(0);
  const endDate = offset(2);
  const seedDates = (await marker.get()).data() ?? { startDate, endDate, experienceMonth };
  await marker.set(seedDates, { merge: true });
  const trip = async (tag, title, destination, dates = {}) => owner.call('/v1/trips', {
    operationId: operation(`trip-${tag}`), title, destination, timezone: 'Asia/Ho_Chi_Minh',
    startDate: null, endDate: null, savedPlaceIds: [], ...dates,
  });
  const main = await trip('summer', 'Từ Đà Lạt đến Vịnh Hạ Long', 'Đà Lạt · Hội An · Hạ Long', { startDate: seedDates.startDate, endDate: seedDates.endDate });
  const hoiAn = await trip('hoi-an', 'Hội An cuối tuần', 'Hội An');
  const mainPath = `/v1/trips/${main.id}`;
  await grant(main.id, companion, 'COMPANION');
  await grant(main.id, viewer, 'VIEWER');
  const stops = [
    { id: 'xuan-huong', title: 'Tản bộ quanh hồ Xuân Hương', placeId: 'da-lat', date: seedDates.startDate, time: '07:30' },
    { id: 'pho-co', title: 'Dạo phố cổ Hội An', placeId: 'hoi-an', date: new Date(Date.parse(seedDates.startDate) + 86400_000).toISOString().slice(0, 10), time: '17:00' },
    { id: 'ha-long', title: 'Ngắm Vịnh Hạ Long', placeId: 'ha-long', date: seedDates.endDate, time: '09:30' },
    { id: 'coffee', title: 'Chọn quán cà phê cho cả nhóm', placeId: null, date: null, time: null },
  ];
  for (const [index, { id, ...stop }] of stops.entries()) {
    await owner.call(mainPath + '/apply', {
      action: 'save-stop', operationId: operation(`stop-${id}`), baseRevision: index + 1, stopId: id,
      fields: { ...stop, dayIndex: null, sharedNote: index === 0 ? 'Tập trung gần bờ hồ lúc 7:15.' : '' },
      privateNote: index === 0 ? 'Nhắc mình mang áo khoác mỏng.' : '',
    });
  }
  await owner.call(mainPath + '/expenses', {
    operationId: operation('expense-shared'), baseRevision: 5, originalAmount: 3_200_000, currency: 'VND', category: 'Lưu trú',
    visibility: 'shared', note: 'Đặt chỗ nghỉ chung cho chuyến đi', splitWith: [owner.uid, companion.uid],
  });
  await companion.call(mainPath + '/expenses', {
    operationId: operation('expense-private'), baseRevision: 6, originalAmount: 120_000, currency: 'VND', category: 'Ăn uống',
    visibility: 'private', note: 'Cà phê và bánh sáng', splitWith: [],
  });
  const original = await owner.call(mainPath + '/share/guide', {
    operationId: operation('publish-guide'), baseRevision: 7, visibility: 'public', travelMonth: seedDates.experienceMonth,
    summary: 'Ba điểm dừng từ phố núi đến phố cổ và vịnh biển, dành cho người thích đi bộ và chụp ảnh.',
    tips: 'Mang áo khoác ở Đà Lạt, ghé Hội An vào chiều muộn và giữ một buổi trống để đi vịnh.',
  });
  const post = (tag, body, visibility, placeIds, guideId = null, actor = owner) => actor.call('/v1/community', {
    operationId: operation(`post-${tag}`), kind: guideId ? 'trip' : 'status', body, visibility, placeIds, mediaIds: [], guideId,
  });
  await post('halong', 'Hạ Long buổi sáng trời trong, rất hợp để ngắm vịnh từ trên boong.', 'public', ['ha-long'], null, companion);
  await post('private', 'Nhắc mình xem lại lịch xe đi Đà Lạt.', 'private', ['da-lat']);
  await post('followers', 'Gửi bạn theo dõi mình: lịch đi bộ Đà Lạt bắt đầu ở hồ Xuân Hương nhé!', 'followers', ['da-lat']);
  const status = await post('hoi-an', 'Mọi người có gợi ý chỗ ngắm đèn lồng ở Hội An vào cuối tuần không?', 'public', ['hoi-an']);
  await post('share', 'Mình chia sẻ lịch trình từ Đà Lạt đến Hạ Long, có ghé Hội An. Lưu lại nếu bạn đang lên kế hoạch nhé!', 'public', ['da-lat', 'hoi-an', 'ha-long'], original.id);
  await companion.call(`/v1/profiles/${owner.handle}/follow`, { enabled: true }, 'PUT');
  const collection = await owner.call('/v1/saved-collections', { operationId: operation('create-collection'), title: 'Đi cùng bạn bè' });
  for (const path of [`place/hoi-an`, `guide/${original.id}`, `post/${status.id}`]) {
    await owner.call(`/v1/saved/${path}`, { enabled: true, collectionId: collection.id }, 'PUT');
  }
  const { id: thread } = await owner.call('/v1/inbox', { tripId: hoiAn.id });
  for (const member of [companion, viewer]) {
    await owner.call(`/v1/inbox/${thread}/members/${member.handle}`, { enabled: true }, 'PUT');
  }
  await owner.call(`/v1/inbox/${thread}/messages`, {
    operationId: operation('group-attachment'), messageId: 'demo-group-attachment', text: 'Mình gửi thẻ chuyến đi để cả nhóm kiểm tra quyền mở nhé.',
    attachment: { type: 'trip', id: hoiAn.id },
  });
  const { id: direct } = await owner.call('/v1/inbox', { handle: viewer.handle });
  await owner.call(`/v1/inbox/${direct}/messages`, {
    operationId: operation('direct-message'), messageId: 'demo-direct-message', text: 'Chào An, mình gửi lịch trình đã mời bạn xem nhé.',
    attachment: { type: 'trip', id: main.id },
  });
  const links = { tripId: main.id, guideId: original.id, threadId: thread, collectionId: collection.id };
  await marker.set({ links }, { merge: true });
  return links;
}

const links = (await marker.get()).data()?.links ?? await seed();
const visual = await seedVisualFixtures({ db, marker, owner, companion, viewer, links });
if(process.env.TRIPMATE_TM94==='today'){
  const {seedToday}=await import('./tm94/seedToday.mjs');
  visual.todayId=await seedToday({owner,companion,operation,offset});
}
const group = await owner.call('/v1/inbox/' + links.threadId);
const extra = process.env.TRIPMATE_UX_TEN === '1'
  ? await Promise.all(['Mai', 'Hà', 'Khôi', 'Lan', 'Dũng', 'Nga', 'Phúc'].map((name, i) => demoActor('ux' + (i + 4), name)))
  : [];
console.log(JSON.stringify({ password, accounts: [owner.email, companion.email, viewer.email, ...extra.map(a => a.email)], unverifiedEmail,
  privateTripId: group.tripId, ...visual }, null, 2));
