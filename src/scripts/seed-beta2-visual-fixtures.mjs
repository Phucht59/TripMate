import {visitsFor} from '@tripmate/api-contract/journey';
import { createHash } from 'node:crypto';

import { readFile } from 'node:fs/promises';
const operation = name => createHash('sha256').update('beta2-visual:' + name).digest('hex').slice(0, 20);
const previousPhoto = '0000000000000-demo-hoi-an-photo';
const photoPostId = '9999999999998-demo-hoi-an-photo';
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

export async function seedVisualFixtures({ db, marker, owner, companion, viewer, links }) {
  if ((await marker.get()).data()?.visualFixtures === 3) return { ...links, photoPostId };
  const { tripId, guideId, threadId } = links;
  const tripPath = '/v1/trips/' + tripId;
  const plan = await owner.call(tripPath);
  const now = Date.now();
  const photoPost = db.doc('beta2Posts/' + photoPostId);
  const fixtureId=process.env.TRIPMATE_NEXT==='disc'?createHash('sha256').update('demo-hoi-an-photo').digest('hex').slice(0,32):'demo-hoi-an-photo';
  const mediaRef = db.doc('beta2Media/'+fixtureId);
  const retired = db.doc('beta2Posts/' + previousPhoto);
  if ((await retired.get()).exists) await retired.update({ withdrawn: true });
  const image = await readFile(new URL('../apps/web/public/assets/catalog/hoi-an-evening.webp',import.meta.url));
  if (!(await photoPost.get()).exists) {
    await db.batch().set(mediaRef, { uid: companion.uid, scope: 'post', bytes: image.length, sha256: createHash('sha256').update(image).digest('hex'), postId: photoPostId })
      .set(photoPost, { uid: companion.uid, createdAt: now - 18 * 60_000,
        body: 'Chiều ở Hội An, tụi mình đi chậm dọc bờ sông Hoài rồi đợi phố lên đèn. Nếu có một buổi tối, bạn sẽ ghé đâu trước?',
        kind: 'photo', visibility: 'public', placeIds: ['hoi-an'], mediaIds: [mediaRef.id], guideId: null, withdrawn: false }).commit();
  }
  for (const [actor, text, placeIds] of [
    [viewer, 'Mình thích đi dọc bờ sông Hoài từ chạng vạng. Đi bộ thêm một chút là đến khu nhiều đèn lồng.', ['hoi-an']],
    [owner, 'Cảm ơn bạn! Mình sẽ để một buổi chiều trống để dạo phố và ghé một quán cà phê.', []],
  ]) {
    await actor.call('/v1/posts/' + photoPostId + '/comments', {
      operationId: operation('reply-' + actor.uid), body: text, placeIds,
    });
  }
  await viewer.call('/v1/community', { operationId: operation('viewer-post'), kind: 'status', visibility: 'public',
    body: 'Đà Lạt sáng sớm yên tĩnh nhất ở quanh hồ Xuân Hương. Mình đi bộ một vòng trước khi ghé quán cà phê.',
    placeIds: ['da-lat'], mediaIds: [], guideId: null });
  await owner.call('/v1/community', { operationId: operation('featured-share'), kind: 'trip', visibility: 'public',
    body: 'Từ hồ Xuân Hương đến vịnh biển, mình ghi lại ba điểm dừng để mọi người dễ lên lịch. Mỗi nơi có một buổi để đi bộ và nghỉ ngơi.',
    placeIds: ['da-lat', 'hoi-an', 'ha-long'], mediaIds: [], guideId });
  await companion.call('/v1/community', { operationId: operation('featured-status'), kind: 'status', visibility: 'public',
    body: 'Cuối tuần mình tới Hội An. Có góc nào đẹp để ngắm phố lên đèn và dạo bên sông Hoài không?',
    placeIds: ['hoi-an'], mediaIds: [], guideId: null });
  for (const [tag, author, title, destination, placeIds] of [
    ['coastal-notes', companion, 'Từ Hội An ra Hạ Long', 'Hội An · Đà Nẵng · Hạ Long', ['hoi-an', 'son-tra', 'ha-long']],
    ['dawn-route', viewer, 'Đường ven biển và một sớm ở Đà Lạt', 'Hạ Long · Đà Nẵng · Đà Lạt', ['ha-long', 'son-tra', 'da-lat']],
  ]) {
    await author.call('/v1/guides', { operationId: operation(tag), title, destination, visibility: 'public',
      summary: 'Ba ngày ghé các điểm dừng dọc hành trình, dành thời gian đi bộ và nghỉ giữa các chặng.',
      tips: 'Để dư thời gian di chuyển và đến sớm để tránh giờ đông.',
      itinerary: placeIds.map((placeId, index) => ({ label: 'Ngày ' + (index + 1), placeIds: [placeId] })),
    });
  }
  for (const [tag, label, place] of [
    ['dalat', 'Một sớm ở Đà Lạt', 'da-lat'], ['halong', 'Hạ Long cuối tuần', 'ha-long'], ['hoian', 'Dạo phố Hội An', 'hoi-an'],
  ]) {
    const { id } = await owner.call('/v1/saved-collections', { operationId: operation('collection-' + tag), title: label });
    await owner.call('/v1/saved/place/' + place, { enabled: true, collectionId: id }, 'PUT');
  }
  await owner.call('/v1/saved/post/' + photoPostId, { enabled: true, collectionId: links.collectionId }, 'PUT');
  await companion.call('/v1/trips/copy', { operationId: operation('companion-copy'), guideId, startDate: null, version: 1 });
  const { id: invitationTrip } = await companion.call('/v1/trips', { operationId: operation('invitation-trip'),
    title: 'Hạ Long cuối tuần', destination: 'Hạ Long', timezone: 'Asia/Ho_Chi_Minh',
    startDate: null, endDate: null, savedPlaceIds: [] });
  await companion.call('/v1/trips/' + invitationTrip + '/invites', {
    operationId: operation('invite-owner'), handle: owner.handle, role: 'COMPANION',
  });
  await db.doc('beta2Accounts/' + owner.uid + '/notifications/demo-retired-chat').set({
    type: 'message', read: false, targetId: 'removed-demo-chat', createdAt: now - 55 * 60_000,
  });
  for (const [actor, tag, text, attachment] of [
    [companion, 'place', 'Mọi người có thể đi bộ từ đây ra bờ sông lúc trời dịu hơn.', { type: 'place', id: 'hoi-an' }],
    [viewer, 'guide', 'Mình đã đọc cẩm nang rồi, phần lịch trình rất dễ theo dõi.', { type: 'guide', id: guideId }],
  ]) {
    await actor.call('/v1/inbox/' + threadId + '/messages', {
      operationId: operation('chat-' + tag), messageId: 'demo-visual-' + tag, text, attachment,
    });
  }
  const overview = await owner.call(tripPath + '/expenses/overview');
  if (!overview.budget) await owner.call(tripPath + '/budget', {
    operationId: operation('budget'), baseRevision: plan.trip.revision, amount: 4_800_000, currency: 'VND',
  }, 'PUT');
  for (const [tag, category, note, originalAmount] of [
    ['lunch', 'Ăn uống', 'Bữa trưa gần hồ Xuân Hương', 480_000],
    ['ride', 'Di chuyển', 'Xe từ phố cổ ra bến thuyền', 320_000],
    ['ticket', 'Vé tham quan', 'Vé tham quan vịnh', 220_000],
  ]) {
    const group = await owner.call(tripPath + '/expenses?visibility=shared');
    if (group.items.some(item => item.note === note)) continue;
    const view = await owner.call(tripPath);
    await owner.call(tripPath + '/expenses', { operationId: operation('expense-' + tag), baseRevision: view.trip.revision,
      originalAmount, currency: 'VND', category, note,
      visibility: 'shared', splitWith: [owner.uid, companion.uid] });
  }

  const date = today();
  const days = [...new Set(plan.activities.filter(stop => stop.date && stop.placeId).map(stop => stop.date))].sort();
  if (plan.trip.state === 'OPEN') for (const [index, day] of days.entries()) {
    const landmark = plan.activities.find(stop => stop.date === day && stop.placeId && !stop.id.startsWith('demo-'));
    if (!landmark) continue;
    for (const [slot, label, time] of [['morning', 'Ghé quán cà phê', '08:30'], ['evening', 'Đi dạo và chụp ảnh', '18:30']]) {
      const stopId = 'demo-' + slot + '-' + index;
      const title = label + (landmark.placeId === 'hoi-an' ? ' ở Hội An' : landmark.placeId === 'da-lat' ? ' ở Đà Lạt' : ' ở Hạ Long');
      const view = await owner.call(tripPath);
      if (view.activities.some(stop => stop.id === stopId || stop.date === day && stop.time === time)) continue;
      await owner.call(tripPath + '/apply', { action: 'save-stop', operationId: operation(stopId),
        baseRevision: view.trip.revision, stopId, repeatOf:visitsFor(view.activities,landmark.placeId)[0].id, fields: { title, placeId: landmark.placeId, date: day, time, dayIndex: null, sharedNote: '' },
        privateNote: '' });
    }
    const view = await owner.call(tripPath);
    const own = await owner.call(tripPath + '/private');
    if (day <= date && !own.visited.includes(landmark.id)) await owner.call(tripPath + '/apply', {
      action: 'check-in', operationId: operation('checkin-' + landmark.id), baseRevision: view.trip.revision, stopId: landmark.id,
    });
  }
  const profile = await owner.call('/v1/memories');
  for (const [placeId, title] of [['ha-long', 'Ngắm vịnh từ bến tàu'], ['hoi-an', 'Phố cổ khi lên đèn']]) {
    if (!profile.items.some(item => item.placeId === placeId)) {
      await db.doc('beta2Accounts/' + owner.uid + '/memories/visual-' + placeId).set({
        tripId, stopId: placeId, placeId, title, visitedAt: now - (placeId === 'ha-long' ? 14 : 21) * 86_400_000, note: '', mediaIds: [],
      });
    }
  }
  await marker.set({ visualFixtures: 3 }, { merge: true });
  return { ...links, photoPostId };
}
