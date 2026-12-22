import { z } from '@hono/zod-openapi';
import { catalog, hoiAnSource, placeSchema, type Place } from './catalog.ts';

const note = z.object({
  subject: z.string(), text: z.string(), source: z.url(), checkedAt: z.iso.date(),
});
export const detailSchema = placeSchema.extend({
  placeOffers:z.literal(true).optional(),
  notes: z.array(note).optional(),
  sameArea: z.array(placeSchema.pick({ id: true, name: true })).max(3).optional(),
});

// These are editorial notes about a city. They must not become a navigable
// place, opening window, or price on the itinerary.
const dalat = 'https://vietnam.travel/things-to-do/8-things-to-do-in-dalat/';
const checkedAt = '2026-12-22';
export const visitorNotes = new Map<string, z.infer<typeof note>[]>([
  ['da-lat', [
    { subject: 'Bên hồ', text: 'Đường ven hồ hợp để đi bộ, chạy nhẹ hoặc dừng uống trà.', source: dalat, checkedAt },
    { subject: 'Ăn sáng', text: 'Ở khu Hòa Bình, bạn có thể tìm bánh căn trứng cút ăn buổi sáng.',
      source: 'https://vietnam.travel/node/829', checkedAt },
    { subject: 'Cà phê', text: 'Thử Cà phê Tùng nếu thích không gian xưa, hoặc tìm hiểu cách rang hạt ở Là Việt.', source: dalat, checkedAt },
  ]],
  ['hoi-an', [
    { subject: 'Buổi sáng', text: 'Đi bộ trong phố cổ trước 9 giờ, ghé bờ sông rồi tìm bánh mì hoặc cao lầu.',
      source: 'https://vietnam.travel/things-to-do/girls-guide-weekend-hoi-an/', checkedAt },
    { subject: 'Cà phê', text: 'Ở Hội An, bạn có thể thử cà phê caramel tại Le Fe hoặc ghé Reaching Out uống trà.',
      source: 'https://vietnam.travel/things-to-do/top-things-to-do-hoi-an/', checkedAt },
    { subject: 'Đi bộ', text: 'Khung giờ dành cho người đi bộ và xe không động cơ thay đổi theo tuyến phố và mùa. Xem thông báo trước khi đi.',
      source: hoiAnSource, checkedAt },
  ]],
]);

function proximity(from: Place, to: Place) {
  if (!from.coordinates || !to.coordinates) return Infinity;
  const rad = Math.PI / 180;
  const [lat, lon] = from.coordinates;
  const [otherLat, otherLon] = to.coordinates;
  // Haversine is monotone in straight-line distance. Never show it as travel time.
  return Math.sin((lat - otherLat) * rad / 2) ** 2 +
    Math.cos(lat * rad) * Math.cos(otherLat * rad) * Math.sin((lon - otherLon) * rad / 2) ** 2;
}

export function placeDetail(place: Place): z.infer<typeof detailSchema> {
  if (process.env.TRIPMATE_VISITOR_NOTES === 'off') return place;
  const sameArea = [...catalog.values()].filter(other => other.id !== place.id &&
    other.destination === place.destination && other.region === place.region)
    .sort((a,b) => proximity(place,a) - proximity(place,b) || a.id.localeCompare(b.id))
    .slice(0,3).map(({id, name}) => ({id, name}));
  return { ...place, notes: visitorNotes.get(place.id), sameArea };
}
