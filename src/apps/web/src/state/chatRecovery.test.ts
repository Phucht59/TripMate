import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { restoreChat, saveChat } from './chatRecovery';

let stored: string | null;
const active = { text: '  Hẹn gặp\n', attachment: null, placeName: '12 Bạch Đằng',
  operationId: 'a'.repeat(20), messageId: 'b'.repeat(20) };
const pending = new Map([['room', { draft: active, error: new Error('private error') }]]);
const day = 86400000;

beforeEach(() => {
  stored = null;
  vi.useFakeTimers();
  vi.setSystemTime(day);
  vi.stubGlobal('sessionStorage', {
    getItem: () => stored,
    setItem: (_: string, data: string) => { stored = data; },
    removeItem: () => { stored = null; },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('turns an interrupted request into an explicit retry, keeping the identical draft reference', () => {
  saveChat('me', {}, new Map([['room', { draft: active }]]));
  const { messages, deliveries } = restoreChat('me');
  expect(messages.room).toEqual(active);
  expect(deliveries.get('room')?.draft).toBe(messages.room);
  expect(deliveries.get('room')?.error).toBeInstanceOf(Error);
  saveChat('me', {}, new Map());
  expect(stored).toBeNull();
});

it('expires the old receipt independently of later edits, reads and other rooms', () => {
  saveChat('me', { room: active }, pending);
  expect(stored).not.toContain('private error');
  vi.setSystemTime(day + 100);
  const next = { ...active, text: '  Next ', messageId: 'c'.repeat(20), operationId: 'd'.repeat(20) };
  saveChat('me', { room: next, other: { ...next, text: 'Other' } }, pending);
  vi.setSystemTime(day * 2 - 1);
  expect(restoreChat('me').deliveries.get('room')?.draft).toEqual(active);
  vi.setSystemTime(day * 2);
  const restored = restoreChat('me');
  expect(restored.deliveries.size).toBe(0);
  expect(restored.messages.room).toEqual(next);
  expect(restored.messages.other.text).toBe('Other');
  vi.setSystemTime(day * 2 + 100);
  expect(restoreChat('me').messages).toEqual({});
  expect(stored).toBeNull();
});

it('removes the tab snapshot on sign-out, account change or a corrupt entry', () => {
  for (const actor of [null, 'another']) {
    saveChat('me', { room: active }, pending);
    expect(restoreChat(actor).deliveries.size).toBe(0);
    expect(stored).toBeNull();
  }
  saveChat('me', { room: active }, pending);
  stored = stored!.replace(active.operationId, 'bad');
  expect(restoreChat('me').messages).toEqual({});
  expect(stored).toBeNull();
  vi.stubGlobal('sessionStorage', undefined);
  saveChat('me', { room: active }, pending);
  expect(restoreChat('me').deliveries.size).toBe(0);
});
