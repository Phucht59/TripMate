import {landmarks} from './landmark-data.ts';
import type {Place} from './catalog.ts';

const north=new Set(['Sa Pa','Hà Nội','Hà Giang','Hạ Long','Ninh Bình']);
const south=new Set(['TP. Hồ Chí Minh','Vũng Tàu','Cần Thơ','Phú Quốc','Đà Lạt']);
const lake='https://visitlamdong.vn/vi/detailnews/?id=news_40646&t=dalat';
const children='https://www.grandmercuredalat.com/vi/news/da-lat-co-gi-choi-cho-tre-em/';
const sources:Record<string,string>={
  'vn-thuy-ta':lake,'vn-thanh-thuy':lake,'vn-vuon-hoa-thanh-pho-da-lat':children,'vn-quang-truong-lam-vien':children,
  'vn-bao-tang-dieu-khac-cham':'https://danangfantasticity.com/cn/bao-tang-dieu-khac-cham-da-nang',
  'vn-cau-truong-tien':'https://vinwonders.com/vi/wonderpedia/news/cau-truong-tien-hue/',
  'vn-cua-hang-luon':'https://vinwonders.com/vi/wonderpedia/news/danh-lam-thang-canh-vinh-ha-long/',
};
// Compared with the referenced OSM node, independently of the visitor information.
export const coordinateChecks=new Map([['vn-bao-tang-quang-ninh','2026-12-27']]);
const visitorInfo:Partial<Record<string,Pick<Place,'hours'|'admission'|'checkedAt'|'visitorSource'>>>={
  'vn-bao-tang-quang-ninh':{
    hours:'Hằng ngày 08:00–12:00. Buổi chiều từ 13:00 đến 17:00 (thứ Hai–Năm) hoặc 22:00 (thứ Sáu–Chủ nhật). Mua vé trước giờ đóng cửa 30 phút.',
    admission:'Người lớn 40.000 ₫. Học sinh, sinh viên có thẻ 20.000 ₫. Trẻ em từ 1,2 m 10.000 ₫, dưới 1,2 m miễn phí.',
    checkedAt:'2026-12-27',
    visitorSource:'https://travel.quangninh.gov.vn/article/bao-tang-quang-ninh-bieu-tuong-than-da-giua-long-ha-long-2d1',
  },
};
const illustration:Record<string,string>={
  'Ẩm thực':'meal','Cà phê':'coffee','Thiên nhiên':'ridge','Văn hóa':'heritage','Đi bộ':'walk','Biển đảo':'coast',
};
const tagHints:Record<string,string>={
  'trong nhà':'Có không gian trong nhà. Hãy kiểm tra giờ đón khách trước khi đi.',
  'gia đình':'Gợi ý đi cùng gia đình. Nhớ xem quy định độ tuổi và dành thời gian nghỉ.',
  'ven hồ':'Gần mặt hồ, có thể kết hợp với một đoạn đi bộ.',
  'ăn sáng':'Gợi ý cho bữa sáng. Nên hỏi giờ bán khi sắp lịch.',
};
const leads:Record<string,string>={
  'vn-thuy-ta':'Dừng chân ở Thủy Tạ, nhìn ra mặt hồ Xuân Hương về hướng cầu Ông Đạo.',
  'vn-thanh-thuy':'Một góc cà phê ven hồ Xuân Hương, nhìn sang phía Thủy Tạ.',
  'vn-cua-hang-luon':'Hỏi tàu về chặng Hang Luồn nếu muốn chèo kayak. Ghim là cửa hang, không phải bến lên tàu.',
  'vn-pho-co-dong-van':'Dành một đoạn đi bộ ở thị trấn Đồng Văn. Điểm này nằm xa trung tâm thành phố Hà Giang.',
  'vn-cot-co-lung-cu':'Điểm dừng ở phía bắc Đồng Văn. Tính riêng thời gian lên núi và đường về.',
  'vn-ga-da-lat':'Ghim chỉ vị trí nhà ga. Kiểm tra lịch tàu và giá vé với đường sắt trước khi đi.',
  'vn-dinh-fansipan':'Ghim đánh dấu đỉnh núi. Hãy chọn điểm xuất phát riêng trước khi tìm đường.',
};
export const pinLeads=new Map<string,string>();
export const localPlaces:Place[]=landmarks.map(([id,name,destination,category,lat,lng,source,labels])=>{
  const aliases=labels?labels.split(','):[];
  const coordinatesSource=source.startsWith('osm/')?'https://www.openstreetmap.org/'+source.slice(4):
    'https://en.wikivoyage.org/wiki/'+source.slice(3);
  const hint=leads[id]??aliases.map(t=>tagHints[t]).find(Boolean);
  if(hint)pinLeads.set(id,hint);
  const free=aliases.includes('miễn phí');
  return {
    id,name,destination,category,aliases,region:north.has(destination)?'Miền Bắc':south.has(destination)?'Miền Nam':'Miền Trung',
    coordinates:[lat,lng],coordinatesSource,
    photo:'/assets/pins/'+(illustration[category]??'walk')+'.svg',
    photoCredit:{title:'Minh họa chủ đề',author:'TripMate',license:'TripMate',url:'https://heytripmate.me/explore'},
    hours:null,admission:free?'Tham quan khu vực công cộng miễn phí, chưa tính dịch vụ':null,
    ...(free?{admissionRangeVnd:[0,0] as [number,number]}:{}),
    checkedAt:null,visitorSource:sources[id]??coordinatesSource,
    ...visitorInfo[id],
  };
});
