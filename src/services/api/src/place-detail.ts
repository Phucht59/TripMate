import { z } from '@hono/zod-openapi';
import { catalog, discoverable, pilotAvailable, hoiAnSource, placeSchema, type Place } from './catalog.ts';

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
const pilotNotes: [string,z.infer<typeof note>[]][] = [
  ['hoi-an-cho', [
    { subject: 'Ăn sáng', text: 'Ghé chợ vào buổi sáng để tìm món địa phương và các quầy bánh. Hãy hỏi giá từng phần trước khi gọi.',
      source: 'https://danangfantasticity.com/food-tour-hoi-an-1-ngay-thuong-thuc-pho-hoi-nhu-nguoi-ban-dia', checkedAt: '2026-12-23' },
  ]],
  ['ga-da-lat', [
    { subject: 'Tàu đi Trại Mát', text: 'Bạn có thể ghé ngắm kiến trúc nhà ga. Nếu muốn đi tàu đến Trại Mát, hãy hỏi giờ khởi hành và chuyến về trước khi xếp lịch.',
      source: 'https://vr.com.vn/tin-tuc--su-kien/chinh-thuc-cong-nhan-ga-da-lat-tro-thanh-diem-du-lich-cua-thanh-pho-ngan-hoa.html', checkedAt: '2026-12-23' },
    { subject: 'Chụp ảnh', text: 'Có thể hẹn chụp ảnh tại nhà ga ở số 1 Quang Trung. Hãy hỏi nhân viên khu vực được phép vào.',
      source: 'https://dalat.vn/vi/detailnews/?id=news_1161&t=dalat', checkedAt: '2026-12-23' },
  ]],
  ['dalat-palace', [
    { subject: 'Chỗ ở', text: 'Khách sạn ở số 2 Trần Phú, Đà Lạt. Nếu muốn phòng hướng hồ, hãy hỏi khách sạn về loại phòng, giá theo ngày và giờ nhận phòng trước khi chốt lịch.',
      source: 'https://www.dalatpalacehotel.com/en/roomssuites/', checkedAt: '2026-12-23' },
  ]],
  ['hai-cafe', [
    { subject: 'Cà phê', text: 'Quán có hai lối vào, ở 98 Nguyễn Thái Học và 111 Trần Phú. Nếu hẹn nhau uống cà phê ban ngày, nhớ thống nhất gặp ở cổng nào.',
      source: 'https://visithoian.com/hai-cafe/', checkedAt: '2026-12-23' },
  ]],
  ['cau-dat', [
    { subject: 'Săn mây', text: 'Có thể ngắm mây lúc bình minh ở khu đồi chè Cầu Đất, tùy thời tiết. Ghim đánh dấu khu đồi. Hãy hỏi lối vào và giờ đón khách trước khi đi.',
      source: 'https://vietnam.travel/things-to-do/chasing-gold-and-clouds-vietnam%E2%80%99s-best-september-escapes/', checkedAt: '2026-12-23' },
  ]],
  ['hoi-an-chua-cau', [
    { subject: 'Chụp ảnh', text: 'Bạn có thể ngắm và chụp ảnh bên ngoài Chùa Cầu từ đường Trần Phú. Giờ lên cầu và vào gian thờ được tính riêng.',
      source: 'https://danangfantasticity.com/en/cac-cay-cau/chua-cau', checkedAt: '2026-12-23' },
    { subject: 'Đi bộ', text: 'Ở phía tây phố cổ, Chùa Cầu nối đường Trần Phú với đường Nguyễn Thị Minh Khai. Bạn có thể ghé cầu khi đi bộ giữa hai phố.',
      source: 'https://hoianheritage.net/vi/di-san-van-hoa/Cau/Chua-Cau-134.html', checkedAt: '2026-12-23' },
  ]],
];
export const visitorNotes = new Map<string, z.infer<typeof note>[]>([
  ...pilotAvailable ? pilotNotes : [],
  ['da-lat', [
    { subject: 'Bên hồ', text: 'Đường ven hồ hợp để đi bộ, chạy nhẹ hoặc dừng uống trà.', source: dalat, checkedAt },
    { subject: 'Ăn sáng', text: 'Ở khu Hòa Bình, bạn có thể tìm bánh căn trứng cút ăn buổi sáng.',
      source: 'https://vietnam.travel/node/829', checkedAt },
    { subject: 'Cà phê', text: 'Thử Cà phê Tùng nếu thích không gian xưa, hoặc tìm hiểu cách rang hạt ở Là Việt.', source: dalat, checkedAt },
    { subject: 'Săn mây', text: 'Nếu muốn ngắm mây trên đồi, hãy dành một buổi riêng trước bình minh. Kiểm tra thời tiết và đường đi trước khi chốt.',
      source: 'https://vietnam.travel/things-to-do/chasing-gold-and-clouds-vietnam%E2%80%99s-best-september-escapes/', checkedAt: '2026-12-23' },
    { subject: 'Chỗ ở', text: 'Nếu thích gặp gỡ người địa phương, bạn có thể tìm homestay hoặc nhà nghỉ do người Đà Lạt quản lý.',
      source: 'https://vietnam.travel/things-to-do/8-things-to-do-in-dalat/', checkedAt: '2026-12-23' },
  ]],
  ['hoi-an', [
    { subject: 'Buổi sáng', text: 'Đi bộ trong phố cổ trước 9 giờ, ghé bờ sông rồi tìm bánh mì hoặc cao lầu.',
      source: 'https://vietnam.travel/things-to-do/girls-guide-weekend-hoi-an/', checkedAt },
    { subject: 'Cà phê', text: 'Ở Hội An, bạn có thể thử cà phê caramel tại Le Fe hoặc ghé Reaching Out uống trà.',
      source: 'https://vietnam.travel/things-to-do/top-things-to-do-hoi-an/', checkedAt },
    { subject: 'Đi bộ', text: 'Khung giờ dành cho người đi bộ và xe không động cơ thay đổi theo tuyến phố và mùa. Xem thông báo trước khi đi.',
      source: hoiAnSource, checkedAt },
    { subject: 'Chỗ ở', text: 'Muốn ở gần biển và ghé phố cổ trong ngày, bạn có thể tìm chỗ nghỉ ở Cửa Đại. Nhớ tính thêm thời gian đi lại.',
      source: 'https://vietnam.travel/things-to-do/the-best-ways-to-explore-the-ancient-town-of-hoi-an/', checkedAt: '2026-12-23' },
  ]],
  ['son-tra', [
    { subject: 'Đường ven biển', text: 'Từ đường ven bán đảo, có những đoạn mở ra tầm nhìn rộng ra biển. Chọn điểm dừng trước khi xếp lịch.',
      source: 'https://vietnam.travel/things-to-do/da-nang-among-top-destinations-year-end-holiday-season/', checkedAt: '2026-12-23' },
  ]],
  ['ha-long', [
    { subject: 'Trên vịnh', text: 'Chèo kayak là một cách ngắm gần các đảo đá vôi. Hỏi trước xem hành trình tàu của bạn có hoạt động này không.',
      source: 'https://vietnam.travel/things-to-do/what-to-do-in-ha-long-bay/', checkedAt: '2026-12-23' },
  ]],
  ['dai-noi', [
    { subject: 'Dấu tích triều Nguyễn', text: 'Trong khu thành, bạn có thể đi từ các cổng lớn đến cung điện và nơi thờ các vua triều Nguyễn.',
      source: 'https://vietnam.travel/place-to-go/north-central-coast/hue/', checkedAt: '2026-12-23' },
  ]],
  ['thien-mu', [
    { subject: 'Bên sông Hương', text: 'Tháp bát giác bảy tầng của chùa nhìn ra sông Hương.',
      source: 'https://vietnam.travel/place-to-go/north-central-coast/hue/', checkedAt: '2026-12-23' },
  ]],
  ['hoa-lo', [
    { subject: 'Lịch sử địa điểm', text: 'Nhà tù được xây từ năm 1896 trên đất làng Phụ Khánh. Trại D từng là một trong những khu giam lớn nhất ở đây.',
      source: 'https://hoalo.vn/Articles/7/26/trung-bay-ngoai-troi.html', checkedAt: '2026-12-23' },
  ]],
  ['dinh-doc-lap', [
    { subject: 'Bên trong Dinh', text: 'Phòng Khánh tiết ở lầu 1, phòng Trình Quốc thư ở lầu 2. Hãy xem sơ đồ tại Dinh để biết khu vực đang mở.',
      source: 'https://dinhdoclap.gov.vn/doan-hoc-sinh-truong-tieu-hoc-minh-dao-tham-quan-di-tich-lich-su-dinh-doc-lap/', checkedAt: '2026-12-23' },
  ]],
  ['bai-sao', [
    { subject: 'Phía nam đảo', text: 'Bãi Sao nằm gần An Thới, ở phía nam Phú Quốc. Bạn có thể xếp các điểm phía nam vào cùng một ngày.',
      source: 'https://vietnam.travel/place-to-go/mekong-delta/phu-quoc/', checkedAt: '2026-12-23' },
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
  const sameArea = [...catalog.values()].filter(other => discoverable(other) && other.id !== place.id &&
    other.destination === place.destination && other.region === place.region)
    .sort((a,b) => proximity(place,a) - proximity(place,b) || a.id.localeCompare(b.id))
    .slice(0,3).map(({id, name}) => ({id, name}));
  return { ...place, notes: visitorNotes.get(place.id), sameArea };
}
