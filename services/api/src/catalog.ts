import { z } from '@hono/zod-openapi';
import { entityId } from '@tripmate/api-contract';
import { ApiError } from './http.ts';

export const placeSchema = z.object({
  id: entityId,
  name: z.string(),
  destination: z.string(),
  region: z.enum(['Miền Bắc', 'Miền Trung', 'Miền Nam', 'Quốc tế']),
  category: z.string(),
  photo: z.string(),
  photoCredit: z.object({ title: z.string(), url: z.url(), license: z.string(), author: z.string() }),
  coordinates: z.tuple([z.number(), z.number()]).nullable(),
  coordinatesSource: z.url().optional(),
  hours: z.string().nullable(),
  admission: z.string().nullable(),
  checkedAt: z.string().nullable(),
});

export type Place = z.infer<typeof placeSchema>;
const places: Place[] = [
  { id: 'hoi-an', name: 'Phố cổ Hội An', destination: 'Hội An', region: 'Miền Trung', category: 'Văn hóa',
    photo: '/assets/catalog/hoi-an.webp',
    photoCredit: { title: 'Lanterns in Hoi An 1', url: 'https://commons.wikimedia.org/wiki/File:Lanterns_in_Hoi_An_1.jpg',
      license: 'CC BY-SA 4.0', author: 'Christophe95' },
    coordinates: [15.883, 108.333], coordinatesSource: 'https://whc.unesco.org/document/217504',
    hours: null, admission: null, checkedAt: null },
  { id: 'da-lat', name: 'Hồ Xuân Hương', destination: 'Đà Lạt', region: 'Miền Nam', category: 'Thiên nhiên',
    photo: '/assets/catalog/da-lat.webp',
    photoCredit: { title: 'Da Lat - Xuan Huong Lake', url: 'https://commons.wikimedia.org/wiki/File:Da_Lat_-_Xuan_Huong_Lake.jpg',
      license: 'CC BY 4.0', author: 'P. Hughes' },
    coordinates: null, hours: null, admission: null, checkedAt: null },
  { id: 'son-tra', name: 'Bán đảo Sơn Trà', destination: 'Đà Nẵng', region: 'Miền Trung', category: 'Thiên nhiên',
    photo: '/assets/catalog/son-tra.webp',
    photoCredit: { title: 'Da Nang and the Son Tra Peninsula', url: 'https://commons.wikimedia.org/wiki/File:Da_Nang_and_the_Son_Tra_Peninsula.jpg',
      license: 'CC BY-SA 4.0', author: 'Christophe95' },
    coordinates: null, hours: null, admission: null, checkedAt: null },
  { id: 'ha-long', name: 'Vịnh Hạ Long', destination: 'Hạ Long', region: 'Miền Bắc', category: 'Thiên nhiên',
    photo: '/assets/catalog/ha-long.webp',
    photoCredit: { title: 'Ha Long Bay - Halong1419', url: 'https://commons.wikimedia.org/wiki/File:Ha_Long_Bay_-_Halong1419.jpg',
      license: 'CC0 1.0', author: 'lumoplank' },
    coordinates: null, hours: null, admission: null, checkedAt: null },
];

export const catalog = new Map(places.map(place => [place.id, place]));

export function verifyPlaces(ids: string[]) {
  if (ids.some(id => !catalog.has(id))) throw new ApiError(422, 'place-unavailable');
}
