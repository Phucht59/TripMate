// Only JS modules are shared. Never put an account, route params or API data here.
export function routeCode<T>(load: () => Promise<T>) {
  let ready: T | undefined;
  let pending: Promise<T> | undefined;
  function prepare() {
    return pending ??= load().then(value => {
      ready = value;
      return value;
    }, error => {
      pending = undefined;
      throw error;
    });
  }
  return { prepare, current: () => ready };
}

type Network = { saveData?: boolean; effectiveType?: string };
export function canPrepare(online: boolean, visible: boolean, network?: Network) {
  return online && visible && !network?.saveData &&
    (!network?.effectiveType || network.effectiveType === '4g');
}

export function prepareNavigation(queue: Array<() => Promise<unknown>>, idleOptions?: IdleRequestOptions) {
  const connection = (navigator as Navigator & { connection?: Network }).connection;
  const allowed = () => canPrepare(navigator.onLine, document.visibilityState === 'visible', connection);
  let stopped = false;
  let timer: number;
  let idle: number | undefined;
  function schedule() {
    if (stopped || !queue.length || !allowed()) return;
    timer = window.setTimeout(() => {
      if (window.requestIdleCallback) idle = window.requestIdleCallback(next, idleOptions);
      else next();
    }, 350);
  }
  function next() {
    if (stopped || !allowed()) return;
    // Stop speculation on failure. Explicit navigation can still retry.
    void queue.shift()?.().then(schedule, () => {});
  }
  schedule();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    if (idle !== undefined) window.cancelIdleCallback(idle);
  };
}
