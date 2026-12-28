import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkTripSize } from '../src/trip-size.ts';

afterEach(() => vi.unstubAllEnvs());

describe('Itinerary storage limits', () => {
  for (const scope of ['plan', 'private'] as const) {
    it('counts UTF-8 bytes in ' + scope + ' and rejects oversized production writes even with the old fixture flag', () => {
      vi.stubEnv('TRIPMATE_ENV', 'production');
      vi.stubEnv('TRIPMATE_DOCUMENT_LIMITS', 'off');
      vi.stubEnv('FIRESTORE_EMULATOR_HOST', undefined);
      vi.stubEnv('FIREBASE_AUTH_EMULATOR_HOST', undefined);
      const path = 'beta2Trips/demo/' + (scope === 'plan' ? 'plans/current' : 'private/traveler');
      const check = (character: string) => {
        const notes = Array.from({ length: 250 }, (_, i) => ({ id: String(i), note: character.repeat(2000) }));
        const row = scope === 'plan' ? { activities: notes } : { stopNotes: Object.fromEntries(notes.map(n => [n.id, n.note])) };
        checkTripSize(path, row, scope);
      };
      expect(() => check('a')).not.toThrow();
      expect(() => check('ộ')).toThrow(expect.objectContaining({ code: scope + '-size-limit', status: 422 }));
    });
  }

  it('applies the cumulative document limit to individually small fields', () => {
    vi.stubEnv('TRIPMATE_DOCUMENT_LIMITS', 'on');
    const path = 'beta2Trips/demo/private/traveler';
    expect(() => checkTripSize(path, { a: 'a'.repeat(530000), b: 'b'.repeat(530000) }, 'private')).toThrow('private-size-limit');
  });
});
