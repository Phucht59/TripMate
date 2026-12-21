import { afterEach, expect, it, vi } from 'vitest';
import { isMuted, setMute } from '../lib/muteKey';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('keeps the theme usable in memory when storage reads and writes are denied', async () => {
  const deny = () => { throw new DOMException('Unavailable', 'SecurityError'); };
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', { getItem: deny, setItem: deny });
  const { usePreferences } = await import('./workspace');
  expect(usePreferences.getState().theme).toBe('system');
  usePreferences.getState().setTheme('dark');
  expect(usePreferences.getState().theme).toBe('dark');
});

it('does not restore a stale preference after a rejected write or share mutes across accounts', async () => {
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => key === 'tripmate.theme' ? 'dark' : null,
    setItem: () => { throw new DOMException('Storage full', 'QuotaExceededError'); },
  });
  const { usePreferences } = await import('./workspace');
  expect(usePreferences.getState().theme).toBe('dark');
  usePreferences.getState().setTheme('light');
  expect(usePreferences.getState().theme).toBe('light');
  setMute('tripmate.mute.member.room', true);
  expect(isMuted('tripmate.mute.member.room')).toBe(true);
  expect(isMuted('tripmate.mute.other.room')).toBe(false);
});
