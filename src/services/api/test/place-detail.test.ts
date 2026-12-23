import {expect, it, vi} from 'vitest';
import {catalog} from '../src/catalog.ts';
import {detailSchema, placeDetail, visitorNotes} from '../src/place-detail.ts';

it('links editorial suggestions without manufacturing a place, price, duration or opening window', () => {
  vi.stubEnv('TRIPMATE_VISITOR_NOTES','on');
  try {
    const before = structuredClone([...catalog]);
    for (const [id, place] of catalog) {
      const {notes, sameArea, ...core} = detailSchema.parse(placeDetail(place));
      expect(core).toEqual(place);
      expect(notes?.[0]?.text.length).toBeGreaterThan(20);
      expect(new Set(notes?.map(n=>n.subject)).size).toBe(notes?.length);
      for (const item of notes ?? []) {
        expect(new URL(item.source).protocol).toBe('https:');
        expect(Object.keys(item).sort()).toEqual(['checkedAt','source','subject','text']);
      }
      for (const link of sameArea ?? []) {
        expect(link.id).not.toBe(id);
        expect(catalog.get(link.id)?.destination).toBe(place.destination);
      }
    }
    expect([...catalog]).toEqual(before);
    expect([...visitorNotes.keys()].sort()).toEqual([...catalog.keys()].sort());
  } finally { vi.unstubAllEnvs(); }
});

it('restores legacy details when editorial notes are disabled', () => {
  vi.stubEnv('TRIPMATE_VISITOR_NOTES','off');
  try {
    for (const place of catalog.values()) {
      expect(placeDetail(place)).toEqual(place);
      expect(placeDetail(place)).not.toHaveProperty('notes');
      expect(placeDetail(place)).not.toHaveProperty('sameArea');
    }
  } finally { vi.unstubAllEnvs(); }
});
