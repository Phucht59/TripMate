import assert from 'node:assert/strict';

// Run outside of timed sections, with the recipient's session throughout.
// The two messages are already part of the chat scenario.
export async function watchNotice(room, request) {
  const find = async mode => (await request('notifications?mode=' + mode)).items
    .find(item => item.type === 'message' && item.href === '/' + room);
  const first = await find('unread');
  assert(first?.version && !first.read);
  const mark = (notice, status) => request(
    'notifications/' + notice.id + '/read?version=' + encodeURIComponent(notice.version), 'PUT', status);
  return async () => {
    assert.equal((await mark(first, 409)).code, 'notice-changed');
    const next = await find('unread');
    assert(next?.version && !next.read);
    assert.equal(next.id, first.id);
    assert.notEqual(next.version, first.version);
    await mark(next, 200);
    const final = await find('all');
    assert(final?.read && final.id === next.id);
    console.log('PASS message replacement, stale acknowledgement, unread and all');
  };
}
