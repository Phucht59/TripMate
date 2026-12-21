export const muteKey = (uid: string, threadId: string) => 'tripmate.mute.' + uid + '.' + threadId;

// Only use the per-account fallback for a setting that could not be persisted.
const fallback = new Map<string, boolean>();
export function isMuted(key: string) {
  try { return fallback.get(key) ?? (localStorage.getItem(key) === 'true'); }
  catch { return fallback.get(key) ?? false; }
}
export function setMute(key: string, value: boolean) {
  try {
    localStorage.setItem(key, String(value));
    fallback.delete(key);
  } catch { fallback.set(key, value); }
}
