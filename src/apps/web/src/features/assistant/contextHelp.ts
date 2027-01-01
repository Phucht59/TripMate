export type Journal = 'private' | 'shared';
export type AccountTrip = {uid: string; generation: number; tripId: string};
type ExpenseRequest = AccountTrip & {operationId: string; visibility: Journal};
export type ExpenseLocation = {visibility: Journal; id?: string};
type SaveResponse = {operationId: string; id?: string; status?: string};

// This is a pointer into a ledger, never evidence of a payment. Only the ledger
// may render its contents after a new authorization check.
export function createExpensePointers() {
  let actor: Pick<AccountTrip,'generation'|'uid'> | undefined;
  const rows = new Map<string, ExpenseLocation>();
  function owns(scope: AccountTrip) {
    return !!scope.uid && actor?.uid === scope.uid && actor.generation === scope.generation;
  }
  return {
    remember(request: ExpenseRequest, result: SaveResponse) {
      if (!request.uid || !request.tripId || !request.operationId || request.operationId !== result.operationId) return;
      // A successful POST has an ID. A recovered GET can confirm just the operation.
      if (result.status === undefined ? !result.id : result.status !== 'confirmed') return;
      if (!owns(request)) {
        rows.clear();
        actor = {uid:request.uid,generation:request.generation};
      }
      rows.delete(request.tripId);
      rows.set(request.tripId,{visibility:request.visibility,id:result.id});
      if (rows.size > 8) rows.delete(rows.keys().next().value!);
    },
    get(scope: AccountTrip) {
      return owns(scope) ? rows.get(scope.tripId) : undefined;
    },
    clear() {
      rows.clear();
      actor = undefined;
    },
  };
}

// Screen identifiers and suggested actions are closed sets. In particular,
// never derive a link, selector or support message from a post or a route ID.
export function helpScreen(pathname: string) {
  const trip = /^\/trips\/[^/?#]+\/(planner|expenses|members|memories)\/?$/.exec(pathname);
  switch (trip?.[1]) {
    case 'planner': return 'planner';
    case 'expenses': return 'expenses';
    case 'members': return 'members';
    case 'memories': return 'memories';
  }
  if (/^\/today\/?$/.test(pathname)) return 'today';
  if (/^\/settings\/?$/.test(pathname)) return 'settings';
  if (/^\/settings\/notifications\/?$/.test(pathname)) return 'notifications';
  if (/^\/settings\/privacy\/?$/.test(pathname)) return 'privacy';
  if (/^\/trips(\/new)?\/?$/.test(pathname)) return 'trips';
  if (/^\/places\/[^/?#]+\/?$/.test(pathname)) return 'place';
  if (/^\/(explore|search)\/?$/.test(pathname)) return 'search';
  if (/^\/(community|posts)(\/|$)/.test(pathname)) return 'community';
  return 'general';
}
export type HelpScreen = ReturnType<typeof helpScreen> | 'access' | 'offline';

export const screenNames: Record<HelpScreen, readonly [string,string]> = {
  expenses: ['Chi phí','Expenses'], planner: ['Lịch trình','Itinerary'],
  members: ['Thành viên','Members'], today: ['Hôm nay','Today'],
  trips: ['Chuyến đi','Trips'], memories: ['Kỷ niệm','Memories'],
  place: ['Địa điểm','Place'], search: ['Khám phá','Explore'],
  community: ['Cộng đồng','Community'], access: ['Quyền truy cập','Access'],
  settings: ['Cài đặt','Settings'], notifications:['Cài đặt thông báo','Notification settings'],
  privacy: ['Quyền riêng tư và dữ liệu','Privacy and data'],
  offline: ['Mất kết nối','Offline'], general: ['TripMate','TripMate'],
};

export function supportNote(screen: HelpScreen, english: boolean) {
  const name=screen==='general'?'TripMate':'TripMate · '+screenNames[screen][english ? 1 : 0];
  return [name,...(english
    ? ['Steps I tried','What happened','What I expected']
    : ['Bước vừa thực hiện','Điều đã xảy ra','Điều mình mong đợi']
  ).map(line=>line+' …')].join('\n');
}
