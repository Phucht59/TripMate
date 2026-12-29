import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {afterEach,expect,it,vi} from 'vitest';

afterEach(()=>{vi.unstubAllEnvs();vi.resetModules();});

it('keeps city words inside a selected lodging name and rejects ambiguous aliases',async()=>{
  vi.stubEnv('TRIPMATE_PILOT_PLACES','on');
  const {catalog}=await import('../src/catalog.ts');
  const {discoverPlaces}=await import('../src/place-detail.ts');
  const hotel=catalog.get('dalat-palace')!;
  const search=(name:string,places=catalog)=>discoverPlaces('cà phê gần '+name,undefined,true,places);
  const first=search(hotel.name);
  expect(first.length).toBeGreaterThanOrEqual(2);
  expect(first.every(p=>p.category==='Cà phê' && p.lead?.includes(hotel.name))).toBe(true);
  for(const alias of hotel.aliases!)expect(search(alias)).toEqual(first);
  const copy=new Map(catalog);
  copy.set('second-hotel',{...hotel,id:'second-hotel',name:'Second hotel'});
  expect(discoverPlaces('cà phê gần '+hotel.aliases![0],undefined,true,copy)).toEqual([]);
  expect(discoverPlaces('cà phê gần '+hotel.name,'Huế',true)).toEqual([]);
});

it('publishes the Companion hotel even without the emulator, not the other trial pins',async()=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-other');
  vi.stubEnv('TRIPMATE_PILOT_PLACES','off');
  vi.stubEnv('TRIPMATE_COMPANION','on');
  const {catalog,verifyPlaces}=await import('../src/catalog.ts');
  const {discoverPlaces}=await import('../src/place-detail.ts');
  expect(catalog.has('hai-cafe')).toBe(false);
  const search=(q:string)=>discoverPlaces(q,undefined,true);
  expect(search('Dalat Palace Heritage Hotel').map(p=>p.id)).toContain('dalat-palace');
  expect(search('cà phê gần Dalat Palace Heritage Hotel').map(p=>p.nearby?.meters)).toEqual([321,480,843,902]);
  expect(search('cà phê gần Khách sạn Đà Lạt Palace')).toHaveLength(4);
  expect(search('cà phê gần Ga Đà Lạt')).toHaveLength(3);
  expect(search('cà phê gần Hồ Xuân Hương')).toHaveLength(4);
  expect(()=>verifyPlaces(['dalat-palace'])).not.toThrow();
});

it('keeps the base catalog outside the local pilot, including nearby suggestions', async()=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-other');
  vi.stubEnv('TRIPMATE_PILOT_PLACES',undefined);
  const {catalog}=await import('../src/catalog.ts');
  const {visitorNotes,placeDetail}=await import('../src/place-detail.ts');
  expect(catalog.has('cau-dat')).toBe(false);
  expect(catalog.has('hai-cafe')).toBe(false);
  expect(catalog.has('dalat-palace')).toBe(false);
  expect(catalog.has('ga-da-lat')).toBe(false);
  expect(visitorNotes.has('hoi-an-chua-cau')).toBe(false);
  const nearby=placeDetail(catalog.get('da-lat')!).sameArea!;
  expect(nearby).toHaveLength(3);
  expect(nearby.every(p=>p.id.startsWith('vn-'))).toBe(true);
});

it('keeps references valid after a restart with pilot discovery off', async()=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-tripmate-foundation');
  vi.stubEnv('FIRESTORE_EMULATOR_HOST','127.0.0.1:19830');
  vi.stubEnv('TRIPMATE_PILOT_PLACES','off');
  const {catalog,discoverable,verifyPlaces}=await import('../src/catalog.ts');
  const {placeDetail}=await import('../src/place-detail.ts');
  for(const [id,source] of [['cau-dat','da-lat'],['hai-cafe','hoi-an'],['ga-da-lat','da-lat'],['dalat-palace','da-lat'],['hoi-an-chua-cau','hoi-an'],['hoi-an-cho','hoi-an']]){
    const p=catalog.get(id)!;
    expect(discoverable(p)).toBe(false);
    expect(()=>verifyPlaces([id])).not.toThrow();
    expect(placeDetail(catalog.get(source)!).sameArea?.every(q=>q.id.startsWith('vn-'))).toBe(true);
    expect(placeDetail(p).coordinates).toEqual(p.coordinates);
    vi.stubEnv('TRIPMATE_PILOT_PLACES','on');
    expect(discoverable(p)).toBe(true);
    const nearby=placeDetail(catalog.get(source)!).sameArea!;
    expect(nearby).toHaveLength(3);
    expect(nearby.every(q=>discoverable(catalog.get(q.id)!))).toBe(true);
    const {discoverPlaces}=await import('../src/place-detail.ts');
    expect(discoverPlaces(p.name).some(q=>q.id===id)).toBe(true);
    vi.stubEnv('TRIPMATE_PILOT_PLACES','off');
  }
});

it('serves distinct attributed pilot images without camera metadata at both sizes',async()=>{
  vi.stubEnv('TRIPMATE_PILOT_PLACES','on');
  const {catalog}=await import('../src/catalog.ts');
  const dir=new URL('../../../apps/web/public/assets/catalog/',import.meta.url);
  const credits=await readFile(new URL('CREDITS.txt',dir),'utf8');
  const photos=new Set<string>();
  for(const id of ['ga-da-lat','hoi-an-chua-cau','hoi-an-cho','dalat-palace','cau-dat','hai-cafe']){
    const place=catalog.get(id)!;
    expect(place.photo).toBe('/assets/catalog/'+id+'.webp');
    expect(credits).toContain(place.photoCredit.url);
    expect(credits).toContain(place.photoCredit.author);
    expect(credits).toContain(place.photoCredit.license);
    if (id==='hoi-an-chua-cau') {
      expect(place.hours).toContain('09:00–11:00, 15:00–22:00');
      expect(place.admission).toContain('Phố cổ Hội An');
      expect(place.admissionRangeVnd).toBeUndefined();
      expect(place.visitorSource).toContain('danangfantasticity.com/');
      expect(place.checkedAt).toBe('2026-12-23');
    } else {
      expect(place.admission).toBeNull();
      expect(place.hours).toBeNull();
    }
    for(const width of [480,1440]){
      const file=id+(width===480?'-thumb':'')+'.webp';
      const bytes=await readFile(new URL(file,dir));
      const info=await sharp(bytes).metadata();
      expect(info.format).toBe('webp');
      expect(info.width).toBe(width);
      expect(info.exif).toBeUndefined();
      expect(info.xmp).toBeUndefined();
      const {data}=await sharp(bytes).resize(16,16).raw().toBuffer({resolveWithObject:true});
      if(width===480)photos.add(data.toString('hex'));
    }
  }
  expect(photos.size).toBe(6);
});

it.each([undefined,'off','on'])('resolves the railway station once with pilot %s', async mode=>{
  vi.stubEnv('GCLOUD_PROJECT','demo-other');
  vi.stubEnv('TRIPMATE_PILOT_PLACES',mode);
  const {discoverPlaces}=await import('../src/place-detail.ts');
  for(const query of ['Ga Đà Lạt','ga da lat','ga xe lua da lat','Dalat Railway Station']){
    const rows=discoverPlaces(query,undefined,true).filter(p=>!p.match);
    expect(rows.map(p=>p.id),query).toEqual([mode==='on'?'ga-da-lat':'vn-ga-da-lat']);
    expect(rows[0].coordinates).toEqual([11.942,108.455]);
    expect(rows[0].admission).toBeNull();
  }
});
