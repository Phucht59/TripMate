// The API can move into a shared chunk evaluated before the app entry.
import './schema-runtime';
import { takeDiscoveryStart } from './discoveryStart';
import { openingFeedPath, takeGuestFeed } from './communityStart';
import { previewFiles as feedPhotos, readLeadingPage, wantsLeadPhoto } from './leadPhoto';
import { feedPlacesRepresentation, firstAlbumAccept } from '@tripmate/api-contract/social';
import { bookmarkRepresentation, heartState, shelfRepresentation } from '@tripmate/api-contract/social';
import { messageHeadRepresentation, shortcutRepresentation, storyPortraitRepresentation } from '@tripmate/api-contract/connection';
import { useCallback, useEffect, useRef, useState } from 'react';
import { type Selection, collectCatalog, createPlaceCache, publicPlacePath } from './catalog';
import { tilePhotoRepresentation, feedPhotoRepresentation, openingRepresentation, photoCheckRepresentation, postRepresentation } from '@tripmate/api-contract/social';
import { errorEnvelope, pageSize } from '@tripmate/api-contract';
import { useSession } from './session';

const baseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const deliberatelyEmpty = {
  'skip-disabled': 'Tạm dừng bỏ qua hoạt động. Bạn vẫn có thể hoàn tác.',
  'skip-changed': 'Trạng thái của bạn đã thay đổi. Hãy tải lại lịch trình.',
  'not-today': 'Hoạt động không thuộc hôm nay theo giờ của chuyến đi.',
  'purpose-unavailable': 'Loại bài này đang tạm tắt. Chọn bài thông thường hoặc giữ lại nháp.',
  'saved-place-unavailable': 'Một điểm vừa bị bỏ lưu. Kiểm tra lại lựa chọn trước khi thêm.',
  'sign-in-required': 'Đăng nhập để tiếp tục.',
  'account-unavailable': 'Tài khoản chưa có quyền truy cập.',
  'onboarding-required': 'Hoàn tất hồ sơ trước khi tiếp tục.',
  'unavailable': 'Nội dung này hiện không khả dụng.',
  'authority-unavailable': 'Chưa thể kết nối. Hãy kiểm tra và thử lại.',
  'firestore-busy': 'Dịch vụ dữ liệu của TripMate đã đạt giới hạn. Vui lòng thử lại sau.',
  'media-unavailable': 'Tính năng tải ảnh hiện chưa khả dụng.',
  'duplicate-memory-photo':'Ảnh đã có trong kỷ niệm này. Hãy bỏ bản trùng trước khi lưu.',
  'media-format': 'Ảnh tải lên chưa được xác nhận. Hãy thử lại với ảnh này.',
  'invalid-request': 'Kiểm tra lại thông tin bạn vừa nhập.',
  'otp-invalid': 'Mã xác minh chưa đúng.',
  'otp-expired': 'Mã xác minh đã hết hạn. Hãy yêu cầu mã mới.',
  'otp-too-many-attempts': 'Đã hết số lượt thử. Hãy yêu cầu mã mới.',
  'otp-cooldown': 'Vui lòng chờ trước khi gửi lại mã.',
  'otp-rate-limited': 'Đã đến giới hạn gửi mã. Hãy thử lại sau.',
  'handle-is-reserved': 'Tên người dùng đã được dành riêng. Hãy chọn tên khác.',
  'handle-already-taken': 'Tên người dùng này đã có người sử dụng.',
  'post-unavailable': 'Nội dung này hiện không khả dụng.',
  'recipient-unavailable': 'Không thể gửi bài nhóm cho người này. Hãy chọn lại người nhận.',
  'collection-unavailable': 'Bộ sưu tập không còn khả dụng. Hãy chọn bộ khác.',
  'guide-version-required': 'Chưa thể gửi phiên bản cẩm nang này. Hãy thử lại sau.',
  'guide-withdrawn': 'Cẩm nang đã thu hồi. Hiện chưa thể xuất bản lại.',
  'membership-changed': 'Quyền tham gia đã thay đổi. Hãy kiểm tra lại trước khi tiếp tục.',
  'request-changed': 'Yêu cầu này đã thay đổi. Hãy tải lại hội thoại.',
  'changed-intent': 'Nội dung đã thay đổi. Hãy lưu lại bằng một thao tác mới.',
  'role-denied': 'Vai trò của bạn không có quyền thực hiện thao tác này.',
  'invite-pending': 'Đã có lời mời đang chờ. Hãy thu hồi trước khi đổi vai trò.',
  'invite-changed': 'Lời mời đã được xử lý. Hãy tải lại để xem trạng thái mới.',
  'already-member': 'Người này đã tham gia chuyến đi.',
  'trip-member-limit': 'Chuyến đi đã đủ 20 thành viên.',
  'invite-expired': 'Lời mời đã hết hạn.',
  'message-request-pending': 'Người nhận chưa chấp nhận tin nhắn chờ.',
  'story-expired': 'Story đã hết hạn.',
  'suggestion-pending': 'Địa điểm này đang chờ duyệt.',
  'trip-activity-limit': 'Chuyến đi đã đủ 250 hoạt động. Hãy điều chỉnh lịch hoặc tạo chuyến khác.',
  'plan-size-limit': 'Lịch chung đã đầy. Hãy rút gọn ghi chú chung hoặc chia lịch thành hai chuyến.',
  'private-size-limit': 'Phần riêng của bạn đã đầy. Hãy rút gọn ghi chú riêng hoặc bớt lời nhắc.',
  'trip-day-limit': 'Chọn tối đa 366 ngày cho một chuyến.',
  'collection-changed': 'Tên bộ sưu tập đã thay đổi. Tải lại để xem tên mới.',
  'bookmark-changed': 'Mục này đã được lưu vào bộ sưu tập khác.',
  'activity-in-future': 'Chưa đến ngày ghé theo giờ địa phương của chuyến. Hãy kiểm tra ngày trên thiết bị.',
  'post-body-long':'Nội dung và nguồn ảnh vượt quá 4.000 ký tự.',
  'post-body-required':'Bài viết này cần có nội dung.',
  'edit-disabled':'Tạm thời chưa thể sửa bài viết.',
  'post-changed':'Bài đã thay đổi ở phiên khác. Hãy so sánh trước khi sửa tiếp.',
  'album-visibility':'Không thể mở rộng người xem của ảnh trong album chuyến đi.',
  'audience-confirmation':'Xác nhận đối tượng mới trước khi lưu.',
  'replies-visibility':'Bài đã có bình luận. Để bảo vệ người bình luận, chỉ có thể thu hẹp người xem.',
  'hide-disabled':'Tạm thời chưa thể ẩn thêm bài viết.',
  'hidden-changed':'Danh sách bài ẩn vừa thay đổi. Tải lại để xem.',
  'day-tools-disabled': 'Tạm thời chưa thể sắp xếp hoặc sao chép ngày.',
  'clock-gap': 'Giờ này không tồn tại ở múi giờ chuyến đi. Hãy chọn giờ khác.',
  'clock-choice': 'Giờ này xuất hiện hai lần. Mở hoạt động để chọn lần giờ hoặc chọn giờ khác.',
  'stop-time-locked': 'Mở khóa giờ trên lịch chung trước khi thay đổi.',
  'priority-disabled': 'Tạm thời chưa thể thêm ưu tiên mới.',
  'lock-disabled': 'Tạm thời chưa thể khóa giờ mới.',
  'activity-outside-trip': 'Chọn một ngày trong lịch hiện tại của chuyến đi.',
  'block-changed': 'Danh sách đã chặn đã thay đổi. Hãy đóng và mở lại danh sách.',
  'memory-changed': 'Kỷ niệm đã thay đổi. Không thể hoàn tác lần đánh dấu này.',
  'conflict': 'Lịch trình đã thay đổi trên máy chủ.',
  'guide-changed':'Cẩm nang đã thay đổi. Hãy kiểm tra bản đã đăng trước khi sửa tiếp.',
  'otp-mail-quota': 'Đã đến giới hạn gửi email. Hãy thử lại sau.',
} as const;

export class TripMateError extends Error {
  constructor(readonly status: number, readonly code: string, readonly requestId?: string,
    readonly retryAfterSeconds?: number, readonly currentRevision?: number,
    readonly field?: string, readonly retryable = false) {
    super(deliberatelyEmpty[code as keyof typeof deliberatelyEmpty] ??
      (status === 503 ? deliberatelyEmpty['authority-unavailable'] : 'Yêu cầu chưa hoàn tất. Vui lòng thử lại.'));
  }
}

// Server capability only. No identity, URL or visibility decision survives a read.
let supportsPhotoDetail = false;
// WebKit removes MIME parameters when constructing a Blob. Track only
// the returned object, never its URL, request or permission decision.
export const isFeedPhoto = (file: Blob) => feedPhotos.has(file);
export type PhotoResponse = Blob | { data: unknown };

type ApiOptions = { exportId?:string; beforeSend?: AbortSignal; onDispatch?: (actor?: string) => void; bookmarkOnly?: boolean; storyPortrait?: boolean; feedPhoto?: boolean|'tile'; messageHead?: boolean; guidePreview?: boolean; feedPlaces?: boolean; inboxPreview?: boolean; priority?: RequestPriority; checkPhoto?: boolean; openingPhoto?: boolean; photoId?: string; method?: string; body?: unknown; signal?: AbortSignal; auth?: 'always' | 'never'; binary?: boolean; generation?: number };

const placeTTL = import.meta.env.VITE_TRIPMATE_ADMIN==='on' && import.meta.env.VITE_FIREBASE_PROJECT_ID==='demo-tripmate-foundation'?0:undefined;
const readPlace = createPlaceCache(placeTTL);
// The feed projection cannot satisfy a map, picker or detail request.
const readFeedPlaces = createPlaceCache(placeTTL);

// Only requests that check the post itself can invalidate its open views.
// Removing a personal bookmark does not check or confer post access.
export async function writePost<T>(postId: string, path: string,
  options: { method: 'POST' | 'PUT' | 'PATCH'; body: unknown; generation: number }) {
  try {
    return await api<T>(path, options);
  } catch (error) {
    handlePostDenial(postId, options.generation, error);
    throw error;
  }
}

function handlePostDenial(postId: string, generation: number, error: unknown) {
  if (generation === useSession.getState().generation && error instanceof TripMateError &&
    error.code !== 'collection-unavailable' && [401, 403, 404, 410].includes(error.status)) {
    window.dispatchEvent(new CustomEvent('tripmate:post-write-denied', { detail: { postId, error } }));
  }
}

export async function setPostHeart(postId: string, generation: number, enabled: boolean) {
  const path = '/v1/posts/' + postId;
  try {
    const result = heartState.safeParse(await writePost(postId, path + '/heart',
      { generation, method: 'PUT', body: { enabled } }));
    if (result.success && result.data.hearted === enabled) return result.data;
    throw new TripMateError(503, 'authority-unavailable');
  } catch (error) {
    const failure = error instanceof SyntaxError ? new TripMateError(503, 'authority-unavailable') : error;
    if (!(failure instanceof TripMateError && failure.status >= 500)) throw failure;
    // The acknowledgement may have been lost after commit. Read once under the
    // same account, keep only the reaction and never replay the mutation.
    const current = await api<{ id: string }>(path, { generation }).catch(readError => {
      handlePostDenial(postId, generation, readError);
      throw readError instanceof SyntaxError ? failure : readError;
    });
    const checked = heartState.safeParse(current);
    if (current?.id === postId && checked.success && checked.data.hearted === enabled) return checked.data;
    throw failure;
  }
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (options.method || options.body !== undefined || options.binary || options.auth === 'always' || !publicPlacePath(path)) {
    return request<T>(path, options);
  }
  // A grid, map and picker can share this anonymous request. Unmounting one
  // reader must not abort the other. The request still has a 12s timeout.
  options.signal?.throwIfAborted();
  const generation = options.generation ?? useSession.getState().generation;
  const feedPlaces = options.feedPlaces && path === '/v1/places';
  const read = feedPlaces ? readFeedPlaces : readPlace;
  const result = await read(path, generation, () => request<T>(path, {
    auth: 'never', generation, feedPlaces, priority: options.priority,
  }));
  options.signal?.throwIfAborted();
  if (generation !== useSession.getState().generation) throw new DOMException('Account changed', 'AbortError');
  return result;
}

async function request<T>(path: string, options: ApiOptions): Promise<T> {
  const { user, verified, generation } = useSession.getState();
  if (options.generation !== undefined && options.generation !== generation) throw new DOMException('Account changed', 'AbortError');
  const actor = options.auth === 'never' || (!verified && options.auth !== 'always') ? null : user;
  const timeout = AbortSignal.timeout(12_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const viaPhoto = supportsPhotoDetail && options.photoId && /^\/v1\/posts\/[a-zA-Z0-9_-]+$/.test(path);
  const target = viaPhoto ? path + '/media/' + encodeURIComponent(options.photoId!) : path;
  const send = async (refresh: boolean) => {
    options.beforeSend?.throwIfAborted();
    signal.throwIfAborted();
    const headers = new Headers();
    if(options.exportId && path.startsWith('/v1/account/export?'))headers.set('X-TripMate-Export',options.exportId);
    if (!options.method && !options.binary && wantsLeadPhoto(path)) {
      const tag=window.tripmateStartCover?.();
      headers.set('Accept',tag?firstAlbumAccept+';cover='+tag:firstAlbumAccept);
    }
    if (options.guidePreview && path === '/v1/guides') headers.set('Accept', shelfRepresentation);
    if (options.feedPlaces && path === '/v1/places') headers.set('Accept', feedPlacesRepresentation);
    if (options.bookmarkOnly && !options.method) headers.set('Accept', bookmarkRepresentation);
    else if (options.messageHead) headers.set('Accept', messageHeadRepresentation);
    else if (options.inboxPreview && path === '/v1/inbox') headers.set('Accept', shortcutRepresentation);
    else if (viaPhoto) headers.set('Accept', postRepresentation);
    else if (options.binary && options.openingPhoto) headers.set('Accept', openingRepresentation);
    else if (options.binary && options.checkPhoto) headers.set('Accept', photoCheckRepresentation);
    else if (options.binary && options.storyPortrait) headers.set('Accept', storyPortraitRepresentation);
    else if (options.binary && options.feedPhoto) headers.set('Accept', options.feedPhoto==='tile'?tilePhotoRepresentation:feedPhotoRepresentation);
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (actor) headers.set('Authorization', `Bearer ${await actor.getIdToken(refresh)}`);
    if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
    options.beforeSend?.throwIfAborted();
    signal.throwIfAborted();
    // Hono marks every response private, no-store. Allow browsers to reuse
    // the preflight, never an authenticated response, across workspace reads.
    const read = actor && !options.method && path.startsWith('/v1/') && !path.startsWith('/v1/auth/');
    options.onDispatch?.(actor?.uid);
    if (!refresh && !options.method && !options.body && target === openingFeedPath) {
      const opening = takeGuestFeed(target, !user && generation === 0 && useSession.getState().ready, signal);
      if (opening) {
        const response = await opening;
        signal.throwIfAborted();
        // Surface failures through the same explicit retry as a normal request.
        // The normal generation guard below runs before parsing any response.
        if (!response) throw new TripMateError(503, 'authority-unavailable');
        return response;
      }
    }
    if (!refresh && !options.method && !options.body && target.startsWith('/v1/discovery?')) {
      const opening = takeDiscoveryStart(target, !user && useSession.getState().ready, signal);
      if (opening) {
        const response = await opening;
        signal.throwIfAborted();
        if (generation !== useSession.getState().generation) throw new DOMException('Account changed', 'AbortError');
        if (response) return response;
      }
    }
    return fetch(baseUrl + target, {
      headers, method: options.method, priority: options.priority ?? (headers.get('Accept')?.startsWith(firstAlbumAccept) ? 'high' : undefined),
      cache: read ? 'default' : 'no-store', signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  };

  let response: Response;
  try {
    response = await send(false);
    // Email verified in another tab: Firebase can restore the updated
    // profile before replacing the pre-verification token. Only re-read
    // the account on that exact mismatch. A normal denial stays final.
    const staleVerification = response.status===403 && actor && verified && !options.method &&
      (path==='/v1/account' || path==='/v1/account?feed=for-you') &&
      useSession.getState().generation===generation && (await actor.getIdTokenResult()).claims.email_verified===false;
    if ((response.status === 401 || staleVerification) && actor && useSession.getState().generation === generation) {
      // This attempt was rejected. A cancelled retry may never reach fetch.
      options.onDispatch?.(undefined);
      response = await send(true);
    }
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new TripMateError(503, 'authority-unavailable');
  }
  if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
  const roadTrip=(import.meta.env.MODE==='device-review' || import.meta.env.VITE_TRIPMATE_DISC==='smart') &&
    actor && !options.method && /^\/v1\/trips\/([a-zA-Z0-9_-]+)$/.exec(path)?.[1];
  function invalidateRoad(grant?:string){
    if(!roadTrip || !actor)return;
    void import('./roadStore').then(m=>m.checkRoadGrant(actor.uid,roadTrip,grant)).catch(()=>{});
  }
  if (!response.ok) {
    if([401,403,404,410].includes(response.status))invalidateRoad();
    const body = errorEnvelope.safeParse(await response.json().catch(() => null));
    // A delayed denial or missing receipt must not affect the next session.
    if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
    if (body.success) {
      const error = body.data;
      throw new TripMateError(response.status, error.code, error.requestId, error.retryAfterSeconds, error.currentRevision, error.field, error.retryable);
    }
    throw new TripMateError(response.status, 'authority-unavailable');
  }
  if (options.binary && response.headers.get('X-TripMate-Post') === postRepresentation) supportsPhotoDetail = true;
  if (viaPhoto && response.headers.get('content-type')?.split(';')[0] !== postRepresentation) {
    // An older server may be restored during a session. Retry the standard
    // detail URL only for a successful incompatible representation, never a denial.
    supportsPhotoDetail = false;
    void response.body?.cancel().catch(() => {});
    return request<T>(path, { ...options, generation, photoId: undefined });
  }
  // A negotiated grant contains JSON. Legacy responses still carry image bytes.
  const grant = options.openingPhoto ? openingRepresentation : options.checkPhoto ? photoCheckRepresentation : undefined;
  const result = !options.binary ? (target===openingFeedPath || target==='/v1/account?feed=for-you'
      ? await readLeadingPage(response,generation,signal) : await response.json())
    : grant && response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === grant
      ? { data: await response.json() }
      : await response.blob();
  if (options.binary && [tilePhotoRepresentation,feedPhotoRepresentation].includes(response.headers.get('content-type')?.replaceAll(' ', '')??'')) {
    feedPhotos.add(result);
  }
  if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
  if(roadTrip)invalidateRoad(result?.offlineGrant);
  return result as T;
}

export function operationKey() {
  return globalThis.crypto.randomUUID().replaceAll('-', '').slice(0, 20);
}

export function endpoint(path: string, query: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '') params.set(key, String(value));
  });
  return params.size ? `${path}?${params}` : path;
}

// Share simultaneous component reads only for this turn. A later visit,
// mutation refresh or permission check always goes to the server.
type Read = { controller: AbortController; result: Promise<unknown>; readers: number };
const simultaneous = new Map<string, Read>();
export function readResource<T>(path: string, signal: AbortSignal) {
  const generation = useSession.getState().generation;
  signal.throwIfAborted();
  const key = generation + ':' + path;
  let pending = simultaneous.get(key);
  if (!pending) {
    const controller = new AbortController();
    pending = { controller, result: api<T>(path, { signal: controller.signal, generation }), readers: 0 };
    simultaneous.set(key, pending);
    queueMicrotask(() => { if (simultaneous.get(key) === pending) simultaneous.delete(key); });
  }
  const read = pending;
  read.readers++;
  signal.addEventListener('abort', () => {
    if (--read.readers === 0) {
      if (simultaneous.get(key) === read) simultaneous.delete(key);
      read.controller.abort();
    }
  }, { once: true });
  return read.result as Promise<T>;
}

type Resource<T> = { key: string; revision: number; data?: T; receivedAt?:number; error?: Error };
export type Page<T> = { items: T[]; nextCursor: string | null };

export async function fetchCatalog<T>(path: string, signal: AbortSignal, selection?: Selection<T>) {
  const generation = useSession.getState().generation;
  const load = (cursor?: string) => {
    const url = new URL(path, 'https://local.invalid');
    if (cursor) url.searchParams.set('cursor', cursor);
    if (generation !== useSession.getState().generation) throw new DOMException('Account changed', 'AbortError');
    signal.throwIfAborted();
    return path === '/v1/places'
      ? api<Page<T>>(url.pathname + url.search, { signal, generation, auth: 'never' })
      : readResource<Page<T>>(url.pathname + url.search, signal);
  };
  return collectCatalog(await load(), load, selection);
}

export async function fetchFeedPlaces<T>(path: string, signal: AbortSignal) {
  const options = { generation: useSession.getState().generation, auth: 'never', priority: 'low', signal } as const;
  const first = await api<Page<T>>(path, { ...options, feedPlaces: true });
  // Old servers and catalogs over the projection limit still return pages.
  return collectCatalog(first, cursor => api<Page<T>>(path + '?cursor=' + encodeURIComponent(cursor), options));
}

export function useCatalog<T>(enabled = true) {
  return useResource<Page<T>>(enabled ? '/v1/places' : null, fetchCatalog<T>);
}

export function useResource<T>(path: string | null, load?: (path: string, signal: AbortSignal) => Promise<T>, keepOnRefresh = false, visit = 0,
  recheckPath?: (value:T)=>string, recheckLoad?: (path:string, signal:AbortSignal)=>Promise<T>) {
  const generation = useSession(state => state.generation);
  const [resource, setResource] = useState<Resource<T> | null>(null);
  const [revision, setRevision] = useState(0);
  const key = `${generation}:${visit}:${keepOnRefresh ? 0 : revision}:${path}`;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    // A full document reload does not unmount the React tree. Cancel reads
    // on unload, but keep them alive when restoring from the back/forward cache.
    const onHide = (event: PageTransitionEvent) => { if (!event.persisted) controller.abort(); };
    window.addEventListener('pagehide', onHide);
    (load ? load(path, controller.signal) : readResource<T>(path, controller.signal)).then(
      data => { if (!controller.signal.aborted) setResource({ key, revision, data, receivedAt:Date.now() }); },
      error => { if (!controller.signal.aborted) setResource({ key, revision, error }); },
    ).finally(() => window.removeEventListener('pagehide', onHide));
    return () => controller.abort();
  }, [key, path, load, revision]);
  // Disabling a read ends the visit. Re-enabling the same path must not
  // revive its previous result or retry prompt before the new read settles.
  if (!path && resource) setResource(null);
  const current = resource?.key === key ? resource : null;
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  // A post can be open above the author's gallery or the following feed.
  // Recheck visibility on both layers after a change in either one.
  useEffect(() => {
    if (!path) return;
    const social = /^\/v1\/places\/[^/]+\/reviews\b/.test(path) || /^\/v1\/(community|profiles|posts|guides|stories|saved|saved-collections)\b/.test(path);
    if (!social && !/^\/v1\/(inbox|notifications)\b/.test(path)) return;
    const onRelation = (event: Event) => {
      const change = (event as CustomEvent<{handle?: string; enabled: boolean; blockChanged?: boolean}>).detail;
      if (!social && !change?.blockChanged) return;
      // A new follow cannot remove access. Keep the paginated reading list
      // intact while revalidating the active post and the author's profile.
      if (change?.enabled && (path.startsWith('/v1/community?mode=for-you')
        || path.endsWith('/comments') || path.startsWith('/v1/guides'))) return;
      if (change?.handle && path.startsWith('/v1/profiles/') && !path.startsWith('/v1/profiles/' + change.handle + '/') && path !== '/v1/profiles/' + change.handle) return;
      // An unfollow can immediately revoke followers-only content. Do not
      // display the previous list or restricted detail during revalidation.
      if (!change?.enabled && keepOnRefresh) {
        setResource(previous => {
          const value = previous?.data;
          if (!change?.blockChanged && value && typeof value === 'object' && 'visibility' in value &&
              value.visibility === 'public' && !('groupId' in value && value.groupId)) return previous;
          return null;
        });
      }
      refresh();
    };
    window.addEventListener('tripmate:following', onRelation);
    const onEdit=()=>{
      if(!/^\/v1\/(community|profiles|posts|saved|inbox|notifications)\b/.test(path))return;
      if(keepOnRefresh)setResource(null);
      refresh();
    };
    window.addEventListener('tripmate:post-edited',onEdit);
    return () => {
      window.removeEventListener('tripmate:following', onRelation);
      window.removeEventListener('tripmate:post-edited',onEdit);
    };
  }, [path, refresh, keepOnRefresh]);
  // A separate authorization check can revoke a retained page before retry.
  const discard = useCallback(() => setResource(null), []);
  // A retained result stays visible during revalidation. Background work
  // must still be able to distinguish that read from an idle resource.
  const refreshing = Boolean(path && current && current.revision !== revision);
  // Bound the time a foreground detail can retain a withdrawn source when
  // another device edits it. No timer for list rows, hidden visits or retries.
  const verify = !refreshing && current?.data && recheckPath && import.meta.env.VITE_TRIPMATE_SOURCE_RECHECK!=='off'
    ? recheckPath(current.data) : undefined;
  useEffect(() => {
    if (!verify || !current) return;
    const controller = new AbortController();
    let deadline: number | undefined;
    let checking=false, blurred=false;
    const check = () => {
      if (document.hidden || checking) return;
      checking=true;
      const expire = (error:Error) => {
        setResource(previous => previous === current ? {key,revision,error} : previous);
      };
      deadline = window.setTimeout(() => {
        controller.abort();
        expire(new TripMateError(503,'authority-unavailable'));
      },10_000);
      void (recheckLoad ? recheckLoad(verify,controller.signal) : api<T>(verify,{generation,signal:controller.signal})).then(data=>{
        if (controller.signal.aborted) return;
        setResource(previous => previous === current ? {key,revision,data,receivedAt:Date.now()} : previous);
      },error=>{
        if (!controller.signal.aborted) expire(error);
      }).finally(()=>window.clearTimeout(deadline));
    };
    const timer=window.setTimeout(check,90_000);
    const onBlur=()=>{blurred=true};
    const onFocus=()=>{if(blurred)check()};
    window.addEventListener('blur',onBlur);
    window.addEventListener('focus',onFocus);
    return () => {
      window.removeEventListener('blur',onBlur);
      window.removeEventListener('focus',onFocus);
      controller.abort();
      window.clearTimeout(timer);
      window.clearTimeout(deadline);
    };
  },[current,verify,generation,key,revision,recheckLoad]);
  // Only the exact authenticated snapshot that started a manual read may
  // adopt it. An edit, revocation or route change wins over a late result.
  const adopt = (data:T) => setResource(previous => current && previous===current &&
    !refreshing && generation===useSession.getState().generation
    ? {key, revision, data, receivedAt:Date.now()} : previous);
  return { data: current?.data, receivedAt:current?.receivedAt, error: current?.error, loading: Boolean(path && !current), refreshing, refresh, discard, adopt };
}

export function useMutation<Input, Output>(action: (input: Input) => Promise<Output>, errorScope?: object) {
  const busy = useRef(false);
  const generation = useSession(state => state.generation);
  const [state, setState] = useState<{ generation: number; pending: boolean; error?: Error; errorScope?: object } | null>(null);
  async function run(input: Input) {
    if (busy.current) return;
    busy.current = true;
    setState({ generation, pending: true });
    try {
      const result = await action(input);
      if (generation === useSession.getState().generation) {
        setState({ generation, pending: false });
        return result;
      }
    } catch (error) {
      if (generation === useSession.getState().generation) setState({ generation, pending: false, error: error as Error, errorScope });
    } finally {
      busy.current = false;
    }
  }
  return { run, pending: state?.generation === generation && state.pending, error: state?.generation === generation && state.errorScope === errorScope ? state.error : undefined };
}

export function readFeedPage<T>(path: string, signal: AbortSignal, restore?: number) {
  if (!restore) return readResource<Page<T>>(path, signal);
  const url = new URL(path, 'http://localhost');
  url.searchParams.set('restore', String(restore));
  return readResource<Page<T> & { restoredPages?: number }>(url.pathname + url.search, signal);
}

export function usePaged<T>(path: string | null, keepOnRefresh: boolean | 'loaded-pages' | 'checked' = false, restorePages = 0,
  firstPage?: (path: string, signal: AbortSignal, restore?: number) => Promise<Page<T> & { restoredPages?: number }>,
  anchor?: { id: string; nextId?: string; atEnd: boolean }, opening?: Page<T>,
  readNext: (path: string, options?: ApiOptions) => Promise<Page<T>> = api<Page<T>>,
  compatible?: (first:Page<T>,next:Page<T>)=>boolean) {
  // A live list can re-read the pages already opened in this session.
  // Only remember a count, never a grant or the previous cursor.
  const checked = keepOnRefresh === 'checked';
  const retainDepth = checked || keepOnRefresh === 'loaded-pages';
  const visited = useRef(0);
  // Restore only a bounded page count. Never retain private objects or old cursors across routes.
  const replay = useCallback(async (source: string, signal: AbortSignal) => {
    const generation = useSession.getState().generation;
    const depth = Math.min(Math.max(restorePages, visited.current), 4);
    // A partially filled final page costs no extra document reads while
    // unchanged. Leave headroom for arrivals in the same authorized request.
    const requested = anchor?.id && anchor.atEnd && depth ? Math.min(depth + 1, 4) : depth;
    const batch = firstPage && await firstPage(source, signal, requested);
    // Older servers and other feeds still restore by cursor.
    signal.throwIfAborted();
    if (generation !== useSession.getState().generation) throw new DOMException('Account changed', 'AbortError');
    let page = batch ?? await readResource<Page<T>>(source, signal);
    let loaded = batch?.restoredPages === requested ? requested : 0;
    const metadata=page;
    const items = [...page.items];
    const seen = new Set<string>();
    // A busy feed can push the reader past the old page boundary. Look up
    // to two pages further, only if neither the post nor its successor is
    // visible. Never issue another request for a stable feed.
    const missing = () => anchor?.id && !items.some(item => item && typeof item === 'object' && 'id' in item &&
      (item.id === anchor.id || item.id === anchor.nextId));
    while (page.nextCursor && !seen.has(page.nextCursor) &&
      (loaded < depth || (loaded < depth + 2 && missing()))) {
      seen.add(page.nextCursor);
      const url = new URL(source, 'http://localhost');
      url.searchParams.set('cursor', page.nextCursor);
      page = await readNext(url.pathname + url.search, { signal, generation });
      if(compatible && !compatible(metadata,page))throw new TripMateError(409,'conflict');
      items.push(...page.items);
      loaded++;
    }
    // Do not increase the saved page count on every unchanged round trip.
    if (requested > depth && loaded === requested && !page.nextCursor && items.length <= (depth + 1) * pageSize) loaded = depth;
    return { ...metadata, items, nextCursor: page.nextCursor, depth: loaded };
  }, [restorePages, firstPage, anchor, readNext,compatible]);
  const restoring = retainDepth || restorePages || anchor?.id;
  const resource = useResource<Page<T> & { depth?: number }>(path, restoring ? replay : firstPage, !checked && !!keepOnRefresh, 0,
    checked && path ? ()=>path : undefined, checked ? replay : undefined);
  // Render the current visit's page while the normal reader adopts it.
  const first: typeof resource = resource.loading && !restoring && opening
    ? { ...resource, loading: false, data: opening } : resource;
  const [additional, setAdditional] = useState<{ path: string; first: Page<T>; data: Page<T> & { depth: number } } | null>(null);
  const loaded = path && additional?.path === path && additional.first === first.data ? additional.data : undefined;
  const depth = loaded?.depth ?? first.data?.depth ?? 0;
  useEffect(() => {
    if (!retainDepth) return;
    visited.current = depth;
    return () => { visited.current = 0; };
  }, [retainDepth, path, depth]);
  const cursor = loaded ? loaded.nextCursor : first.data?.nextCursor;
  const more = useMutation(async () => {
    if (!path || !cursor || !first.data) return;
    const url = new URL(path, 'http://localhost');
    url.searchParams.set('cursor', cursor);
    const next = await readNext(url.pathname + url.search);
    if(compatible && !compatible(first.data,next))throw new TripMateError(409,'conflict');
    setAdditional({ path, first: first.data, data: { depth: depth + 1, items: [...(loaded?.items ?? []), ...next.items], nextCursor: next.nextCursor } });
  }, loaded ?? first.data);
  return { ...first, depth, resetDepth:()=>{visited.current=0}, items: [...(first.data?.items ?? []), ...(loaded?.items ?? [])], cursor, more };
}

// Limit automatic reads and let the reader continue beyond the fourth page.
export function useVisiblePages<T>(page: ReturnType<typeof usePaged<T>>, empty: boolean) {
  const { cursor, depth, loading, error, more } = page;
  const failure = error ?? more.error;
  const denied = failure instanceof TripMateError && [401, 403, 404].includes(failure.status);
  const searching = Boolean(empty && cursor && !loading && !failure && depth < 3);
  const next = () => void more.run(undefined);
  useEffect(() => {
    if (searching && !more.pending) void more.run(undefined);
  }, [searching, more]);
  return { denied, searching, next, failure, retry: denied || error ? page.refresh : next };
}
