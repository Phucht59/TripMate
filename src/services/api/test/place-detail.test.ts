import {expect, it, vi} from 'vitest';
import {catalog} from '../src/catalog.ts';
import {detailSchema, discoverySchema, discoverPlaces, placeDetail, visitorNotes} from '../src/place-detail.ts';

it('links editorial suggestions without manufacturing a place, price, duration or opening window', () => {
  vi.stubEnv('TRIPMATE_VISITOR_NOTES','on');
  try {
    const before = structuredClone([...catalog]);
    for (const [id, place] of catalog) {
      const {notes, sameArea, lead, gallery, ...core} = detailSchema.parse(placeDetail(place));
      expect(core).toEqual(place);
      expect(new Set(gallery?.map(item=>item.id)).size).toBe(gallery?.length);
      for(const item of gallery??[]){
        expect(item.credit.url).toMatch(/^https:/);
        if(item.noteId)expect(notes?.map(n=>n.id)).toContain(item.noteId);
      }
      expect(new Set(notes?.map(n=>n.id)).size).toBe(notes?.length);
      if(lead)expect(notes?.some(n=>n.text===lead)).toBe(false);
      expect(notes?.[0]?.text.length).toBeGreaterThan(20);
      expect(new Set(notes?.map(n=>n.subject)).size).toBe(notes?.length);
      for (const item of notes ?? []) {
        expect(item.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
        expect(new URL(item.source).protocol).toBe('https:');
        expect(Object.keys(item).sort()).toEqual(['checkedAt','id',...item.idea?['idea']:[],...item.options?['options']:[],'source','subject','text']);
        for(const option of item.options??[]){
          expect(item.text).toContain(option.name);
          expect(option.id).toMatch(/^[a-z0-9-]+$/);
        }
        if(item.idea)expect(item.idea.length).toBeGreaterThan(8);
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

it.each([
  ['ha long','ha-long'],[' Hạ   Long ','ha-long'],['da lat','da-lat'],['Đà Lạt','da-lat'],['dalat','da-lat'],
])('ranks an exact place or area before mentions for %s',(query,id)=>{
  const [item]=discoverPlaces(query,undefined,true);
  expect(item.id).toBe(id);
  expect(item.match).toBeUndefined();
});

it.each([
  ['kayak','ha-long'],['cao   lau','hoi-an'],['Cà phê Tùng','da-lat'],['ca phe tung','da-lat'],
])('links %s to the source note without turning it into a plannable venue',(query,id)=>{
  expect(discoverPlaces(query)).toEqual([]);
  const items=discoverPlaces(query,undefined,true);
  expect(items).toHaveLength(1);
  const item=discoverySchema.parse(items[0]);
  expect(item.id).toBe(id);
  expect(item.match).toBeDefined();
  expect(placeDetail(catalog.get(id)!).notes).toContainEqual(item.match);
  expect(discoverPlaces(query,'Quốc tế',true)).toEqual([]);
  vi.stubEnv('TRIPMATE_VISITOR_NOTES','off');
  try { expect(discoverPlaces(query,undefined,true)).toEqual([]) } finally {vi.unstubAllEnvs()}
});

it('only features published notes reachable from their place',()=>{
  for(const item of discoverPlaces('',undefined,true)){
    if(!item.feature)continue;
    expect(placeDetail(catalog.get(item.id)!).notes?.map(n=>n.id)).toContain(item.feature.noteId);
  }
});
