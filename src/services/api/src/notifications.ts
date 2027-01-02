import { createRoute, z } from '@hono/zod-openapi';
import { bearer, entityId, pageQuery, pageSize } from '@tripmate/api-contract';
import { FieldPath, type Transaction, type Query } from 'firebase-admin/firestore';
import {standaloneTasksEnabled,taskMember} from './team-tasks.ts';
import {offsetDate} from './trip-write.ts';
import { notification, noticeVersion } from '@tripmate/api-contract/connection';
import { pageOf } from '@tripmate/api-contract/social';
import { acknowledgement } from './accounts.ts';
import { blocked, resolveTripAccess, tripPermissions } from './trip-access.ts';
import { enabledAuthor, postVisible, readPage } from './community.ts';
import { ApiError, responses, type ApiScope } from './http.ts';
import { readGuide } from './guides.ts';
import { resolveChat, visibleGroupNotice } from './inbox.ts';
import { listReader } from './list-reader.ts';
import { recipientInvite } from './invites.ts';

import { noticeVersionOf } from './notice-version.ts';

async function noticePage(transaction: Transaction, query: Query, cursor?: string) {
  // Continue an already-open list in its original document ID order until refresh.
  if (cursor && !cursor.startsWith('nt1_')) return readPage(query, cursor, pageSize, transaction);

  // A message or guide can reuse its document ID. Retain the time seen by the
  // reader so moving or deleting that document cannot move the page boundary.
  let page = query.orderBy('createdAt', 'desc').orderBy(FieldPath.documentId(), 'desc').limit(pageSize);
  if (cursor) {
    const parts = /^nt1_(\d{1,16})_([A-Za-z0-9_-]+)$/.exec(cursor);
    if (!parts || !Number.isSafeInteger(Number(parts[1]))) throw new ApiError(422, 'invalid-input');
    page = page.startAfter(Number(parts[1]), parts[2]);
  }
  const { docs } = await transaction.get(page);
  const last = docs.at(-1);
  const nextCursor = last && docs.length === pageSize ? `nt1_${last.get('createdAt')}_${last.id}` : null;
  return { rows: docs, nextCursor };
}

export function registerNotifications({ app, db, member }: ApiScope) {
  app.openapi(createRoute({
    method: 'get', path: '/v1/notifications', middleware: [member] as const, security: bearer,
    request: { query: pageQuery.extend({ mode: z.enum(['unread', 'all']).optional() }) },
    responses: responses(pageOf(notification), 'Actor-owned notifications with current deep links'),
  }), async c => {
    const uid = c.get('actor').uid;
    const { cursor, mode } = c.req.valid('query');
    const store = db();
    const base = store.collection(`beta2Accounts/${uid}/notifications`);
    c.header('Cache-Control','private, no-store');
    // Read the list and its deep-link permissions in the same snapshot. A
    // replaced message cannot mix one notice version with another target.
    const {items, nextCursor} = await store.runTransaction(async transaction => {
      const page = await noticePage(transaction, mode === 'unread' ? base.where('read', '==', false) : base, cursor);
      const tx = listReader(store,transaction);
      // Several stops can point at the same large plan. Decode it once in
      // this snapshot, after each notice has passed its own actor checks.
      const plans = new Map<string, Promise<FirebaseFirestore.DocumentData | undefined>>();
      function currentPlan(tripId: string) {
        const prior = plans.get(tripId);
        if (prior) return prior;
        const plan = tx.get(store.doc('beta2Trips/' + tripId + '/plans/current')).then(doc => doc.data());
        plans.set(tripId, plan);
        return plan;
      }
      const items = await Promise.all(page.rows.map(async doc => {
        const row = doc.data();
        const root = { id: doc.id, version: noticeVersionOf(doc.updateTime), type: row.type, read: row.read, createdAt: row.createdAt };
        let href: string | null = null;
        let taskId:string|undefined;
        let schedule:z.infer<typeof notification>['schedule'];
        let invitation:z.infer<typeof notification>['invitation'];
        let label = 'Nội dung này hiện không khả dụng.';
        try {
          if (row.type === 'schedule') {
            const access=await resolveTripAccess(store,tx,uid,row.targetId);
            if (access && tripPermissions.contribute(access.role) && !await blocked(store,tx,uid,row.actor)) {
              const plan=await currentPlan(row.targetId);
              if (plan && plan.revision===access.trip.revision) {
                const stop=plan.activities.find((item:{id:string})=>item.id===row.stopId);
                let due:string|undefined;
                if (row.taskId) {
                  const direct=row.stopId===null && standaloneTasksEnabled();
                  const task=stop || direct ? (await tx.get(store.doc('beta2Trips/'+row.targetId+'/teamTasks/'+row.taskId))).data() : undefined;
                  const memberId=taskMember(access.ownerUid,access.trip.ownerEpoch,uid,access.grantVersion);
                  const handoff=task?.offered && task.backup===memberId;
                  const inScope=direct ? task?.taskId===row.taskId && task?.stopId===null : stop && task?.stopId===stop.id;
                  if(inScope && task && !task.done && (task.member===memberId || handoff)){
                    href='/trips/'+row.targetId+'/planner?tasks=1';
                    taskId=row.taskId;
                    due=offsetDate(direct?access.trip.startDate:stop.date,-task.daysBefore)??undefined;
                    label=(handoff?'Đề nghị bàn giao · ':'Việc nhóm · ')+task.title+(due?' · '+due:'');
                  }
                } else if (row.roundId) {
                  href='/trips/'+row.targetId+'/planner?round=1';
                  label='Nhóm đã chốt lịch · '+access.trip.title;
                } else if (stop) {
                  href='/trips/'+row.targetId+'/planner?stop='+row.stopId;
                  label='Lịch đã đổi · '+[stop.title,stop.date || (stop.dayIndex ? 'Ngày '+stop.dayIndex : ''),stop.time].filter(Boolean).join(' · ');
                } else label='Hoạt động này không còn trong lịch trình.';
                // Derive priority only from this fresh, authorized plan. Never attach trip
                // details to a redacted, completed or reassigned notice.
                if(href){
                  const date=taskId ? due : stop?.date;
                  schedule={tripId:row.targetId,title:access.trip.title,zone:access.trip.timezone,
                    ...(date && {date}),...(!taskId && stop?.time && {time:stop.time})};
                }
              }
            }
          } else if (row.type === 'invite') {
            const { row: invite, trip } = await recipientInvite(store, tx, row.targetId, uid);
            if (invite.state === 'accepted') {
              label = `Đã tham gia · ${trip.title}`;
              href = `/trips/${invite.tripId}/planner`;
            } else {
              label = `Bạn được mời vào chuyến ${trip.title}`;
              href = `/invites/${row.targetId}`;
              const issuer=await tx.get(store.doc('beta2Accounts/'+invite.issuer));
              const sender=issuer.get('displayName');
              invitation={role:invite.role,expiresAt:invite.expiresAt,
                ...(typeof sender==='string' && {sender})};
            }
          } else if (row.type === 'message') {
            const room=await resolveChat(store, tx, row.targetId, uid);
            if(room.kind==='trip' && !await visibleGroupNotice(store,tx,row.targetId,uid,row))return null;
            label = room.kind==='trip' ? 'Tin nhắn nhóm' : 'Tin nhắn riêng';
            href = `/inbox/${row.targetId}`;
          } else if (row.type === 'comment') {
            const post = (await tx.get(store.doc('beta2Posts/' + row.targetId))).data();
            if (post?.uid === uid && await postVisible(store, tx, post, uid) && await postVisible(store, tx, post, row.actor)) {
              const author = await enabledAuthor(store, row.actor, uid, tx);
              if (author) {
                href = '/posts/' + row.targetId;
                label = (author.displayName || '@' + author.handle) + ' đã bình luận về bài viết của bạn.';
              }
            }
          } else if (row.type === 'mention') {
            const post = (await tx.get(store.doc('beta2Posts/' + row.targetId))).data();
            if (post && await postVisible(store, tx, post, uid) && !await blocked(store, tx, uid, post.uid)) {
              const member=store.doc('members/'+post.uid);
              const [author, active] = await Promise.all([
                tx.get(store.doc('beta2Accounts/' + post.uid)),
                tx.checks ? tx.checks.active(member) : tx.get(member).then(doc =>
                  doc.get('enabled') === true && doc.get('status') !== 'disabling'),
              ]);
              if (author.exists && active) {
                label = (author.data()?.displayName || 'Một người bạn') + ' đã nhắc đến bạn trong bài viết.';
                href = '/posts/' + row.targetId;
              }
            }
          } else if (row.type === 'guide') {
            // A legacy aggregate has an unambiguous target only while the original
            // first edition is the sole publication. Never infer a later edition.
            const version=row.guideVersion;
            if((version===undefined || (Number.isSafeInteger(version) && version>0)) &&
              Number.isSafeInteger(row.count) && row.count>0){
              const guide=await readGuide(store,row.targetId,uid,version,tx);
              if(guide?.ownerUid===uid && (version!==undefined || (guide.data.version===1 && !guide.republished))){
                label=row.count+' lượt tạo chuyến · Bản '+guide.data.version+' · '+guide.data.title;
                href='/guides/'+row.targetId+'?version='+guide.data.version;
              }
            }
          }
        } catch (error) {
          if (!(error instanceof ApiError && (error.status === 404 || error.status === 410))) throw error;
        }
        if(mode==='unread' && row.type==='message' && !href)return null;
        return notification.parse({ ...root, label, href, ...(taskId && {taskId}), ...(schedule && {schedule}), ...(invitation && href && {invitation}) });
      }));
      return {items, nextCursor:page.nextCursor};
    }, { readOnly: true });
    return c.json({ items: items.filter(row=>row!==null).sort((a, b) => b.createdAt - a.createdAt), nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/notifications/{id}/read', middleware: [member] as const, security: bearer,
    request: { params: z.object({ id: entityId }), query: z.object({ version: noticeVersion.optional(), seenMessage:entityId.optional() }) },
    responses: responses(acknowledgement, 'Mark the displayed notification read. A stale version returns 409 if the replacement is unread.'),
  }), async c => {
    const store = db();
    const ref = store.doc(`beta2Accounts/${c.get('actor').uid}/notifications/${c.req.valid('param').id}`);
    const { version,seenMessage } = c.req.valid('query');
    await store.runTransaction(async tx => {
      const row = await tx.get(ref);
      if (!row.exists || !row.updateTime) throw new ApiError(404, 'unavailable');
      if (row.get('read') === true) return;
      // Previous clients omit the version. Keep that request shape valid.
      if (version && version !== noticeVersionOf(row.updateTime)) throw new ApiError(409, 'notice-changed');
      if (seenMessage && (!version || row.get('type')!=='message' || row.get('latest')!==seenMessage)) throw new ApiError(409, 'notice-changed');
      tx.update(ref, { read: true });
    });
    return c.json({ ok: true as const }, 200);
  });
}
