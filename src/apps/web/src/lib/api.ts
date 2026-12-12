import { useCallback, useEffect, useRef, useState } from 'react';
import { collectCatalog } from './catalog';
import { errorEnvelope } from '@tripmate/api-contract';
import { useSession } from './session';

const baseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const deliberatelyEmpty = {
  'sign-in-required': 'Đăng nhập để tiếp tục.',
  'account-unavailable': 'Tài khoản chưa có quyền truy cập.',
  'onboarding-required': 'Hoàn tất hồ sơ trước khi tiếp tục.',
  'unavailable': 'Nội dung này hiện không khả dụng.',
  'authority-unavailable': 'Chưa thể kết nối. Hãy kiểm tra và thử lại.',
  'media-unavailable': 'Tính năng tải ảnh hiện chưa khả dụng.',
  'media-format': 'Ảnh cần có định dạng WebP và dung lượng tối đa 1 MB.',
  'invalid-request': 'Kiểm tra lại thông tin bạn vừa nhập.',
  'otp-invalid': 'Mã xác minh chưa đúng.',
  'otp-expired': 'Mã xác minh đã hết hạn. Hãy yêu cầu mã mới.',
  'otp-too-many-attempts': 'Đã hết số lượt thử. Hãy yêu cầu mã mới.',
  'otp-cooldown': 'Vui lòng chờ trước khi gửi lại mã.',
  'otp-rate-limited': 'Đã đến giới hạn gửi mã. Hãy thử lại sau.',
  'handle-is-reserved': 'Tên người dùng đã được dành riêng. Hãy chọn tên khác.',
  'handle-already-taken': 'Tên người dùng này đã có người sử dụng.',
  'changed-intent': 'Nội dung đã thay đổi. Hãy lưu lại bằng một thao tác mới.',
  'role-denied': 'Vai trò của bạn không có quyền thực hiện thao tác này.',
  'invite-expired': 'Lời mời đã hết hạn.',
  'message-request-pending': 'Người nhận chưa chấp nhận tin nhắn chờ.',
  'story-expired': 'Story đã hết hạn.',
  'conflict': 'Lịch trình đã thay đổi trên máy chủ.',
  'otp-mail-quota': 'Đã đến giới hạn gửi email. Hãy thử lại sau.',
} as const;

export class TripMateError extends Error {
  constructor(readonly status: number, readonly code: string, readonly requestId?: string,
    readonly retryAfterSeconds?: number, readonly currentRevision?: number) {
    super(deliberatelyEmpty[code as keyof typeof deliberatelyEmpty] ??
      (status === 503 ? deliberatelyEmpty['authority-unavailable'] : 'Yêu cầu chưa hoàn tất. Vui lòng thử lại.'));
  }
}

type ApiOptions = { method?: string; body?: unknown; signal?: AbortSignal; auth?: 'always' | 'never'; binary?: boolean; generation?: number };

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { user, verified, generation } = useSession.getState();
  if (options.generation !== undefined && options.generation !== generation) throw new DOMException('Account changed', 'AbortError');
  const actor = options.auth === 'never' || (!verified && options.auth !== 'always') ? null : user;
  const timeout = AbortSignal.timeout(12_000);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const send = async (refresh: boolean) => {
    const headers = new Headers();
    if (options.body !== undefined) headers.set('Content-Type', 'application/json');
    if (actor) headers.set('Authorization', `Bearer ${await actor.getIdToken(refresh)}`);
    if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
    return fetch(baseUrl + path, {
      headers, method: options.method, cache: 'no-store', signal,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  };

  let response: Response;
  try {
    response = await send(false);
    if (response.status === 401 && actor && useSession.getState().generation === generation) response = await send(true);
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new TripMateError(503, 'authority-unavailable');
  }
  if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
  if (!response.ok) {
    const body = errorEnvelope.safeParse(await response.json().catch(() => null));
    if (body.success) {
      const error = body.data;
      throw new TripMateError(response.status, error.code, error.requestId, error.retryAfterSeconds, error.currentRevision);
    }
    throw new TripMateError(response.status, 'authority-unavailable');
  }
  const result = options.binary ? await response.blob() : await response.json();
  if (useSession.getState().generation !== generation) throw new DOMException('Account changed', 'AbortError');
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

type Resource<T> = { key: string; data?: T; error?: Error };
export type Page<T> = { items: T[]; nextCursor: string | null };

async function fetchCatalog<T>(path: string, signal: AbortSignal) {
  const generation = useSession.getState().generation;
  const load = (cursor?: string) => api<Page<T>>(endpoint(path, { cursor }), { signal, generation });
  return collectCatalog(await load(), load);
}

export function useCatalog<T>() {
  return useResource<Page<T>>('/v1/places', fetchCatalog<T>);
}

export function useResource<T>(path: string | null, load?: (path: string, signal: AbortSignal) => Promise<T>, keepOnRefresh = false) {
  const generation = useSession(state => state.generation);
  const [resource, setResource] = useState<Resource<T> | null>(null);
  const [revision, setRevision] = useState(0);
  const key = `${generation}:${keepOnRefresh ? 0 : revision}:${path}`;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    (load ? load(path, controller.signal) : api<T>(path, { signal: controller.signal })).then(
      data => { if (!controller.signal.aborted) setResource({ key, data }); },
      error => { if (!controller.signal.aborted) setResource({ key, error }); },
    );
    return () => controller.abort();
  }, [key, path, load, revision]);
  const current = resource?.key === key ? resource : null;
  const refresh = useCallback(() => setRevision(value => value + 1), []);
  return { data: current?.data, error: current?.error, loading: Boolean(path && !current), refresh };
}

export function useMutation<Input, Output>(action: (input: Input) => Promise<Output>) {
  const busy = useRef(false);
  const generation = useSession(state => state.generation);
  const [state, setState] = useState<{ generation: number; pending: boolean; error?: Error } | null>(null);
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
      if (generation === useSession.getState().generation) setState({ generation, pending: false, error: error as Error });
    } finally {
      busy.current = false;
    }
  }
  return { run, pending: state?.generation === generation && state.pending, error: state?.generation === generation ? state.error : undefined };
}

export function usePaged<T>(path: string | null, keepOnRefresh = false) {
  const first = useResource<Page<T>>(path, undefined, keepOnRefresh);
  const [additional, setAdditional] = useState<{ path: string; first: Page<T>; data: Page<T> } | null>(null);
  const loaded = path && additional?.path === path && additional.first === first.data ? additional.data : undefined;
  const cursor = loaded ? loaded.nextCursor : first.data?.nextCursor;
  const more = useMutation(async () => {
    if (!path || !cursor || !first.data) return;
    const url = new URL(path, 'http://localhost');
    url.searchParams.set('cursor', cursor);
    const next = await api<Page<T>>(url.pathname + url.search);
    setAdditional({ path, first: first.data, data: { items: [...(loaded?.items ?? []), ...next.items], nextCursor: next.nextCursor } });
  });
  return { ...first, items: [...(first.data?.items ?? []), ...(loaded?.items ?? [])], cursor, more };
}
