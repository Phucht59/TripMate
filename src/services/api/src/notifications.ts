import { createRoute, z } from '@hono/zod-openapi';
import { bearer, entityId, pageQuery } from '@tripmate/api-contract';
import { notification } from '@tripmate/api-contract/connection';
import { pageOf } from '@tripmate/api-contract/social';
import { acknowledgement } from './accounts.ts';
import { readPage } from './community.ts';
import { ApiError, responses, type ApiScope } from './http.ts';
import { resolveChat } from './inbox.ts';
import { recipientInvite } from './invites.ts';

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
    const page = await readPage(mode === 'unread' ? base.where('read', '==', false) : base, cursor);
    const items = await Promise.all(page.rows.map(doc => {
      const row = doc.data();
      const root = { id: doc.id, type: row.type, read: row.read, createdAt: row.createdAt };
      return store.runTransaction(async tx => {
        let href: string | null = null;
        let label = 'Nội dung này hiện không khả dụng.';
        try {
          if (row.type === 'invite') {
            const { trip } = await recipientInvite(store, tx, row.targetId, uid);
            label = `Bạn được mời vào chuyến ${trip.title}`;
            href = `/invites/${row.targetId}`;
          } else if (row.type === 'message') {
            await resolveChat(store, tx, row.targetId, uid);
            label = 'Bạn có tin nhắn mới.';
            href = `/inbox/${row.targetId}`;
          } else if (row.type === 'guide') {
            const guide = (await tx.get(store.doc(`beta2Guides/${row.targetId}`))).data();
            if (guide?.ownerUid === uid && guide.withdrawn !== true) {
              label = `${row.count} người vừa dùng Living Guide của bạn.`;
              href = `/guides/${row.targetId}`;
            }
          }
        } catch (error) {
          if (!(error instanceof ApiError && (error.status === 404 || error.status === 410))) throw error;
        }
        return notification.parse({ ...root, label, href });
      }, { readOnly: true });
    }));
    return c.json({ items: items.sort((a, b) => b.createdAt - a.createdAt), nextCursor: page.nextCursor }, 200);
  });
  app.openapi(createRoute({
    method: 'put', path: '/v1/notifications/{id}/read', middleware: [member] as const, security: bearer,
    request: { params: z.object({ id: entityId }) },
    responses: responses(acknowledgement, 'Notification marked read'),
  }), async c => {
    const ref = db().doc(`beta2Accounts/${c.get('actor').uid}/notifications/${c.req.valid('param').id}`);
    if (!(await ref.get()).exists) throw new ApiError(404, 'unavailable');
    await ref.update({ read: true });
    return c.json({ ok: true as const }, 200);
  });
}
