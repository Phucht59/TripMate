import {cityPlace} from './world-cities.ts';
import { z } from '@hono/zod-openapi';
import { entityId } from '@tripmate/api-contract';
import {localPlaces} from './landmarks.ts';
import { ApiError } from './http.ts';

export const placeSchema = z.object({
  id: entityId,
  name: z.string(),
  country:z.string().optional(),countryCode:z.string().optional(),timezone:z.string().optional(),
  aliases: z.array(z.string()).optional(),
  destination: z.string(),
  region: z.enum(['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế']),
  category: z.string(),
  photo: z.string(),
  photoCredit: z.object({ title: z.string(), url: z.url(), license: z.string(), author: z.string() }),
  coordinates: z.tuple([z.number(), z.number()]).nullable(),
  coordinatesSource: z.url().optional(),
  hours: z.string().nullable(),
  admission: z.string().nullable(),
  admissionRangeVnd:z.tuple([z.number().int().nonnegative(),z.number().int().nonnegative()]).optional(),
  checkedAt: z.string().nullable(),
  visitorSource: z.url().optional(),
});

export type Place = z.infer<typeof placeSchema>;
export const hoiAnSource = 'https://hoianheritage.net/index.php/vi/news/Tin-tuc-su-kien/thong-bao-ve-hoat-dong-tham-quan-khu-pho-co-hoi-an-1711.html';
const places: Place[] = [
  { id: 'hoi-an', name: 'Phố cổ Hội An', destination: 'Hội An', region: 'Miền Trung', category: 'Văn hóa',
    photo: '/assets/catalog/hoi-an.webp',
    photoCredit: { title: 'Lanterns in Hoi An 1', url: 'https://commons.wikimedia.org/wiki/File:Lanterns_in_Hoi_An_1.jpg',
      license: 'CC BY-SA 4.0', author: 'Christophe95' },
    coordinates: [15.883, 108.333], coordinatesSource: 'https://whc.unesco.org/document/217504',
    hours: null, admissionRangeVnd:[80000,120000], admission: '80.000 ₫ hoặc 120.000 ₫ tùy loại vé', checkedAt: '2026-12-22',
    visitorSource: hoiAnSource },
  { id: 'da-lat', aliases: ['Xuan Huong Lake'], name: 'Hồ Xuân Hương', destination: 'Đà Lạt', region: 'Miền Nam', category: 'Thiên nhiên',
    photo: '/assets/catalog/da-lat.webp',
    photoCredit: { title: 'Da Lat - Xuan Huong Lake', url: 'https://commons.wikimedia.org/wiki/File:Da_Lat_-_Xuan_Huong_Lake.jpg',
      license: 'CC BY 4.0', author: 'P. Hughes' },
    coordinates: [11.9418694, 108.4466611], coordinatesSource: 'https://en.wikipedia.org/wiki/Xu%C3%A2n_H%C6%B0%C6%A1ng_Lake', hours: null, admission: null, checkedAt: null },
  { id: 'son-tra', name: 'Bán đảo Sơn Trà', destination: 'Đà Nẵng', region: 'Miền Trung', category: 'Thiên nhiên',
    photo: '/assets/catalog/son-tra.webp',
    photoCredit: { title: 'Da Nang and the Son Tra Peninsula', url: 'https://commons.wikimedia.org/wiki/File:Da_Nang_and_the_Son_Tra_Peninsula.jpg',
      license: 'CC BY-SA 4.0', author: 'Christophe95' },
    coordinates: [16.1197, 108.2868], coordinatesSource: 'https://en.wikipedia.org/wiki/S%C6%A1n_Tr%C3%A0_Mountain', hours: null, admission: null, checkedAt: null },
  { id: 'ha-long', aliases: ['Ha Long Bay'], name: 'Vịnh Hạ Long', destination: 'Hạ Long', region: 'Miền Bắc', category: 'Thiên nhiên',
    photo: '/assets/catalog/ha-long.webp',
    photoCredit: { title: 'Ha Long Bay - Halong1419', url: 'https://commons.wikimedia.org/wiki/File:Ha_Long_Bay_-_Halong1419.jpg',
      license: 'CC0 1.0', author: 'lumoplank' },
    coordinates: [20.9, 107.2], coordinatesSource: 'https://en.wikipedia.org/wiki/H%E1%BA%A1_Long_Bay', hours: null, admission: null, checkedAt: null },
  { id: 'dai-noi', name: 'Đại Nội Huế', destination: 'Huế', region: 'Miền Trung', category: 'Văn hóa',
    photo: '/assets/catalog/dai-noi.webp',
    photoCredit: { title: 'Ngọ Môn · Huế (2024)', url: 'https://commons.wikimedia.org/wiki/File:Hu%E1%BA%BF_%282024%29_-_Meridian_Gate_-_Ng%E1%BB%8D_M%C3%B4n_%28Ho%C3%A0ng_th%C3%A0nh_Hu%E1%BA%BF%29_-_img_01.jpg', license: 'CC BY 4.0', author: 'Chainwit.' },
    coordinates: [16.46972,107.57778], coordinatesSource: 'https://en.wikipedia.org/wiki/Imperial_City_of_Hu%E1%BA%BF',
    hours: null, admission: null, checkedAt: null },
  { id: 'thien-mu', aliases:['miễn phí'], name: 'Chùa Thiên Mụ', destination: 'Huế', region: 'Miền Trung', category: 'Văn hóa',
    photo: '/assets/catalog/thien-mu.webp',
    photoCredit: { title: 'Hue ThienMuPagoda', url: 'https://commons.wikimedia.org/wiki/File:Hue_ThienMuPagoda.JPG', license: 'CC BY-SA 1.0', author: 'Daniel6651' },
    coordinates: [16.453599,107.544812], coordinatesSource: 'https://en.wikipedia.org/wiki/Thi%C3%AAn_M%E1%BB%A5_Pagoda',
    hours: null, admission: 'Miễn phí tham quan chùa', admissionRangeVnd:[0,0], checkedAt: null,
    visitorSource:'https://vinwonders.com/vi/wonderpedia/news/tham-quan-chua-thien-mu-hue/' },
  { id: 'hoa-lo', aliases: ['Hoa Lo Prison'], name: 'Di tích Nhà tù Hỏa Lò', destination: 'Hà Nội', region: 'Miền Bắc', category: 'Văn hóa',
    photo: '/assets/catalog/hoa-lo.webp',
    photoCredit: { title: 'Hỏa Lò Prison', url: 'https://commons.wikimedia.org/wiki/File:H%E1%BB%8Fa_L%C3%B2_Prison.jpg',
      license: 'CC BY-SA 4.0', author: 'Christophe95' },
    coordinates: [21.02538, 105.84643], coordinatesSource: 'https://mapcarta.com/W340128580',
    hours: '08:00 – 17:00', admissionRangeVnd:[50000,50000], admission: '50.000 ₫', checkedAt: '2026-12-22', visitorSource: 'https://hoalo.vn/Articles/4/26034/thong-tin-ve-gia-ve-tham-quan-ban-ngay.html' },
  { id: 'dinh-doc-lap', aliases: ['Independence Palace'], name: 'Dinh Độc Lập', destination: 'TP. Hồ Chí Minh', region: 'Miền Nam', category: 'Văn hóa',
    photo: '/assets/catalog/dinh-doc-lap.webp',
    photoCredit: { title: 'Ho Chi Minh City - Independence Palace', url: 'https://commons.wikimedia.org/wiki/File:Ho_Chi_Minh_City_-_Independence_Palace.jpg',
      license: 'CC BY 4.0', author: 'P. Hughes' },
    coordinates: [10.776944, 106.695274], coordinatesSource: 'https://www.latlong.net/place/independence-palace-ho-chi-minh-city-vietnam-1279.html',
    hours: '07:00 – 18:00', admissionRangeVnd:[40000,80000], admission: '40.000 ₫ chỉ vào Dinh · 80.000 ₫ gồm khu trưng bày', checkedAt: '2026-12-22', visitorSource: 'https://dinhdoclap.gov.vn/gio-tham-quan/' },
  { id: 'bai-sao', name: 'Bãi Sao', destination: 'Phú Quốc', region: 'Miền Nam', category: 'Thiên nhiên',
    photo: '/assets/catalog/bai-sao.webp',
    photoCredit: { title: 'Bai-sao-phu-quoc-tuonglamphotos', url: 'https://commons.wikimedia.org/wiki/File:Bai-sao-phu-quoc-tuonglamphotos.jpg',
      license: 'CC BY-SA 4.0', author: 'Trantuonglam' },
    coordinates: [10.058171, 104.037492], coordinatesSource: 'https://commons.wikimedia.org/wiki/File:Bai-sao-phu-quoc-tuonglamphotos.jpg',
    hours: null, admission: null, checkedAt: null, visitorSource: 'https://vietnam.travel/place-to-go/mekong-delta/phu-quoc/' },
];

const pilot: Place[] = [
  { id: 'hoi-an-cho', name: 'Chợ Hội An', aliases: ['Hoi An Central Market', 'Chợ trung tâm Hội An'],
    destination: 'Hội An', region: 'Miền Trung', category: 'Ăn sáng', photo: '/assets/catalog/hoi-an-cho.webp',
    photoCredit: { title: 'Hoi An Central Market (15242392187)', author: 'Gary Todd', license: 'CC0 1.0',
      url: 'https://commons.wikimedia.org/wiki/File:Hoi_An_Central_Market_%2815242392187%29.jpg' },
    coordinates: [15.8768, 108.33136], coordinatesSource: 'https://mapcarta.com/35926856',
    hours: null, admission: null, checkedAt: null },
  { id: 'ga-da-lat', name: 'Ga Đà Lạt', aliases: ['Ga xe lửa Đà Lạt', 'Dalat Railway Station', 'Da Lat Station'],
    destination: 'Đà Lạt', region: 'Miền Nam', category: 'Đi lại', photo: '/assets/catalog/ga-da-lat.webp',
    photoCredit: { title: 'Dalat railway station (44450860715)', url: 'https://commons.wikimedia.org/wiki/File:Dalat_railway_station_%2844450860715%29.jpg',
      license: 'CC BY-SA 2.0', author: 'Tran Anh Khoa (zorrotran)' },
    coordinates: [11.942, 108.455], coordinatesSource: 'https://en.wikipedia.org/wiki/Da_Lat_station',
    hours: null, admission: null, checkedAt: null },
  { id: 'dalat-palace', name: 'Dalat Palace Heritage Hotel', aliases: ['Khách sạn Đà Lạt Palace', 'Dalat Palace Hotel', 'Lang Bian Palace Hotel'],
    destination: 'Đà Lạt', region: 'Miền Nam', category: 'Lưu trú', photo: '/assets/catalog/dalat-palace.webp',
    photoCredit: { title: 'Dalat Palace Hotel (22412263774)', author: 'Sandra Cohen-Rose and Colin Rose', license: 'CC BY-SA 2.0',
      url: 'https://commons.wikimedia.org/wiki/File:Dalat_Palace_Hotel_%2822412263774%29.jpg' },
    coordinates: [11.937583, 108.440478], coordinatesSource: 'https://www.wikidata.org/wiki/Q5210229',
    hours: null, admission: null, checkedAt: null },
  { id: 'hai-cafe', name: 'Hai Café', aliases: ['Hai Cafe Courtyard', 'Cà phê Hai Hội An'],
    destination: 'Hội An', region: 'Miền Trung', category: 'Cà phê', photo: '/assets/catalog/hai-cafe.webp',
    photoCredit: { title: 'Hai Café Tran Phu street in Hoi An', author: 'Vuong Tri Binh', license: 'CC BY-SA 4.0',
      url: 'https://commons.wikimedia.org/wiki/File:Hai_Caf%C3%A9_Tran_Phu_street_in_Hoi_An.jpg' },
    coordinates: [15.87662, 108.32796], coordinatesSource: 'https://mapcarta.com/vi/N5674096880',
    hours: null, admission: null, checkedAt: null },
  { id: 'cau-dat', name: 'Đồi chè Cầu Đất', aliases: ['Đồi trà Cầu Đất', 'Cau Dat Tea Hill'],
    destination: 'Đà Lạt', region: 'Miền Nam', category: 'Săn mây', photo: '/assets/catalog/cau-dat.webp',
    photoCredit: { title: 'Doi che Cau Dat', author: 'Khánh Hmoong', license: 'CC BY 2.0',
      url: 'https://commons.wikimedia.org/wiki/File:Doi_che_Cau_Dat.jpg' },
    coordinates: [11.88225, 108.55748], coordinatesSource: 'https://mapcarta.com/vi/N11916396494',
    hours: null, admission: null, checkedAt: null },
  { id: 'hoi-an-chua-cau', name: 'Chùa Cầu', aliases: ['Cầu Nhật Bản', 'Lai Viễn Kiều', 'Japanese Covered Bridge'],
    destination: 'Hội An', region: 'Miền Trung', category: 'Văn hóa', photo: '/assets/catalog/hoi-an-chua-cau.webp',
    photoCredit: { title: '2024 Hội An - Japanese Covered Bridge (Chùa Cầu) after renovation - img 06',
      url: 'https://commons.wikimedia.org/wiki/File:2024_H%E1%BB%99i_An_-_Japanese_Covered_Bridge_%28Ch%C3%B9a_C%E1%BA%A7u%29_after_renovation_-_img_06.jpg', license: 'CC BY 4.0', author: 'Chainwit.' },
    coordinates: [15.87707, 108.32601], coordinatesSource: 'https://en.wikipedia.org/wiki/Japanese_Covered_Bridge',
    hours: 'Lên cầu và vào gian thờ 09:00–11:00, 15:00–22:00', admission: 'Trong vé tham quan Phố cổ Hội An',
    visitorSource: 'https://danangfantasticity.com/en/cac-cay-cau/chua-cau', checkedAt: '2026-12-23' },
];

// Keep IDs resolvable for existing plans and saves when the pilot is taken out of discovery.
export const pilotAvailable = process.env.TRIPMATE_PILOT_PLACES === 'on' ||
  (process.env.GCLOUD_PROJECT === 'demo-tripmate-foundation' && !!process.env.FIRESTORE_EMULATOR_HOST);
// A published landmark must resolve on the same public directory used for
// detail, saving, and route validation. Keep the other trial entries gated.
const companionPins = new Set(['dalat-palace']);
const livePins=process.env.TRIPMATE_COMPANION==='on'
  ? pilot.filter(place=>companionPins.has(place.id)) : [];
const entries=[...places,...(pilotAvailable?pilot:livePins),...localPlaces];
const external=new Map<string,Place>();
export function rememberWorld(place:Place){
  external.set(place.id,place);
  if(external.size>1024)external.delete(external.keys().next().value!);
}
// Only curated entries participate in catalog iteration and editorial indexes.
// Individual city references decode a small indexed block on demand.
class Catalog extends Map<string,Place>{
  override get(id:string):Place|undefined{
    return super.get(id)??external.get(id)??(typeof id==='string' && id.startsWith('world-g')?cityPlace(id):undefined);
  }
  override has(id:string){return !!this.get(id)}
}
export const catalog = new Catalog(entries.map(place => [place.id, place]));
if(catalog.size!==entries.length)throw Error('Duplicate TripMate place ID');
export function discoverable(place: Place) {
  // Only the public pin ships by default. Keep old pilot references valid
  // but never show both editions of the station in a search or map.
  if(place.id==='vn-ga-da-lat' && catalog.has('ga-da-lat'))return process.env.TRIPMATE_PILOT_PLACES==='off';
  if(companionPins.has(place.id) && process.env.TRIPMATE_COMPANION==='on')return true;
  return process.env.TRIPMATE_PILOT_PLACES !== 'off' || !pilot.some(p=>p.id===place.id);
}

export function verifyPlaces(ids: string[]) {
  if (ids.some(id => !catalog.has(id))) throw new ApiError(422, 'place-unavailable');
}
