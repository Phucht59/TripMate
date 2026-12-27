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
      if(id.startsWith('vn-')){
        expect(notes).toEqual([]);
        expect(core.coordinatesSource).toMatch(/^https:/);
        expect(core.photoCredit.title).toBe('Minh họa chủ đề');
        if(id==='vn-bao-tang-quang-ninh'){
          expect(core.hours).toContain('08:00–12:00');
          expect(core.hours).toContain('13:00');
          expect(core.hours).toContain('17:00');
          expect(core.hours).toContain('22:00');
          expect(core.visitorSource).toMatch(/^https:\/\/travel\.quangninh\.gov\.vn\//);
          expect(core.coordinatesSource).toBe('https://www.openstreetmap.org/node/5395107122');
        }else expect(core.hours).toBeNull();
      }else expect(notes?.[0]?.text.length).toBeGreaterThan(20);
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
    expect([...visitorNotes.keys()].sort()).toEqual([...catalog.keys()].filter(id=>!id.startsWith('vn-')).sort());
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
  ['kayak','ha-long','vn-cua-hang-luon'],['cao   lau','hoi-an','vn-cao-lau-khong-gian-xanh'],
  ['Cà phê Tùng','da-lat','vn-ca-phe-tung'],['ca phe tung','da-lat','vn-ca-phe-tung'],
])('keeps the source note separate from an independently mapped venue for %s',(query,id,pin)=>{
  expect(discoverPlaces(query).map(row=>row.id)).toEqual(query==='kayak'?[]:[pin]);
  const items=discoverPlaces(query,undefined,true);
  expect(items).toHaveLength(2);
  const item=discoverySchema.parse(items.find(row=>row.match));
  expect(items.find(row=>!row.match)?.id).toBe(pin);
  expect(item.id).toBe(id);
  expect(item.match).toBeDefined();
  expect(placeDetail(catalog.get(id)!).notes).toContainEqual(item.match);
  expect(discoverPlaces(query,'Quốc tế',true)).toEqual([]);
  vi.stubEnv('TRIPMATE_VISITOR_NOTES','off');
  try { expect(discoverPlaces(query,undefined,true).map(row=>row.id)).toEqual([pin]) } finally {vi.unstubAllEnvs()}
});

it('only features published notes reachable from their place',()=>{
  for(const item of discoverPlaces('',undefined,true)){
    if(!item.feature)continue;
    expect(placeDetail(catalog.get(item.id)!).notes?.map(n=>n.id)).toContain(item.feature.noteId);
  }
});
