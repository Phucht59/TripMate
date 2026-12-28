import {placeEvidence} from '@tripmate/api-contract/social';
import {visitorPin} from '@tripmate/api-contract/admin';
import {usesFirebaseEmulators} from '../lib/firebase-admin.mjs';
import {pinLeads} from './landmarks.ts';
import {matchesVenueName,venueScore} from './venue-search.ts';
import {currentIdeas,edition,editionEnabled,storyPhoto} from './disc/edition.ts';
import {galleryImage,placeGallery} from './place-gallery.ts';
import { matchesSearch, searchText, matchesTravelSubject, tripIntent, travelText } from '@tripmate/api-contract/search';
import { z } from '@hono/zod-openapi';
import { catalog, discoverable, pilotAvailable, hoiAnSource, placeSchema, type Place } from './catalog.ts';

const sourceNote = z.object({
  options:z.array(z.object({id:z.string(),name:z.string()})).optional(),
  idea:z.string().max(100).optional(), subject: z.string(), text: z.string(), source: z.url(), checkedAt: z.iso.date(),
});
const note = sourceNote.extend({id:z.string(),topic:z.string().optional(),scope:z.enum(['area','here']).optional(),
  venues:z.array(z.object({name:z.string(),placeId:z.string().optional(),noteId:z.string().optional()})).optional(),
  photoSrc:z.string().optional(),revision:z.number().int().optional(),mention:z.string().optional()});
export type VisitorNote=z.infer<typeof note>;
// A name in an article can refer to another approved note. Only link an
// actual venue when it has a unique exact name in the visible local catalog.
export function withVenues(item:VisitorNote,parent:Place,places:ReadonlyMap<string,Place>=catalog):VisitorNote{
  if(!item.idea || item.topic!=='Cà phê' || item.scope!=='area' ||
    process.env.VITE_TRIPMATE_COMPANION!=='on' || !usesFirebaseEmulators() ||
    process.env.GCLOUD_PROJECT!=='demo-tripmate-foundation' || process.env.VERCEL || process.env.TRIPMATE_ENV==='production')return item;
  const normalize=(name:string)=>name.trim().normalize('NFC').toLocaleLowerCase('vi');
  const options=item.options?.length?item.options:
    normalize(item.idea).startsWith(normalize(item.subject)+',')?[{name:item.subject,id:item.id}]:[];
  if(!options.length)return item;
  const notes=notesFor(parent.id);
  const venues=options.map(({name,id})=>{
    const label=normalize(name);
    const matching=[...places.values()].filter(p=>p.id!==parent.id && p.category===item.topic &&
      p.destination===parent.destination && p.region===parent.region && normalize(p.name)===label && discoverable(p));
    if(matching.length===1 && matching[0].coordinates)return {name,placeId:matching[0].id};
    const article=notes.find(n=>n.id===id && n.topic===item.topic && (normalize(n.subject)===label ||
      normalize(n.subject).startsWith(label+' ')));
    return {name,...(article && {noteId:article.id})};
  });
  return {...item,venues};
}
export const discoverySchema = placeSchema.extend({
  entrance:visitorPin.optional(),canonical:z.string().optional(),
  lead:z.string().optional(), match:note.optional(),
  nearby:z.object({anchor:z.string(),origin:placeSchema.pick({id:true,photo:true,coordinates:true}).partial({coordinates:true}).optional(),meters:z.number().int().min(0).max(2000),
    bearing:z.number().int().min(0).max(359).optional()}).optional(),
  feature:z.object({title:z.string(),topic:z.string(),subject:z.string(),excerpt:z.string(),thumbnail:z.string().optional(),noteId:z.string(),order:z.number().int()}).optional(),
});
export const detailSchema = discoverySchema.extend({
  evidence:placeEvidence.optional(),
  gallery:z.array(galleryImage).max(12).optional(),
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
    { id:'an-sang', subject: 'Ăn sáng', text: 'Ghé chợ vào buổi sáng để tìm món địa phương và các quầy bánh. Hãy hỏi giá từng phần trước khi gọi.',
      source: 'https://danangfantasticity.com/food-tour-hoi-an-1-ngay-thuong-thuc-pho-hoi-nhu-nguoi-ban-dia', checkedAt: '2026-12-23' },
  ]],
  ['ga-da-lat', [
    { id:'tau-di-trai-mat', subject: 'Tàu đi Trại Mát', text: 'Bạn có thể ghé ngắm kiến trúc nhà ga. Nếu muốn đi tàu đến Trại Mát, hãy hỏi giờ khởi hành và chuyến về trước khi xếp lịch.',
      source: 'https://vr.com.vn/tin-tuc--su-kien/chinh-thuc-cong-nhan-ga-da-lat-tro-thanh-diem-du-lich-cua-thanh-pho-ngan-hoa.html', checkedAt: '2026-12-23' },
    { id:'chup-anh', subject: 'Chụp ảnh', text: 'Có thể hẹn chụp ảnh tại nhà ga ở số 1 Quang Trung. Hãy hỏi nhân viên khu vực được phép vào.',
      source: 'https://dalat.vn/vi/detailnews/?id=news_1161&t=dalat', checkedAt: '2026-12-23' },
  ]],
  ['dalat-palace', [
    { id:'cho-o', subject: 'Chỗ ở', text: 'Khách sạn ở số 2 Trần Phú, Đà Lạt. Nếu muốn phòng hướng hồ, hãy hỏi khách sạn về loại phòng, giá theo ngày và giờ nhận phòng trước khi chốt lịch.',
      source: 'https://www.dalatpalacehotel.com/en/roomssuites/', checkedAt: '2026-12-23' },
  ]],
  ['hai-cafe', [
    { id:'ca-phe', subject: 'Cà phê', text: 'Quán có hai lối vào, ở 98 Nguyễn Thái Học và 111 Trần Phú. Nếu hẹn nhau uống cà phê ban ngày, nhớ thống nhất gặp ở cổng nào.',
      source: 'https://visithoian.com/hai-cafe/', checkedAt: '2026-12-23' },
  ]],
  ['cau-dat', [
    { id:'san-may', subject: 'Săn mây', text: 'Có thể ngắm mây lúc bình minh ở khu đồi chè Cầu Đất, tùy thời tiết. Ghim đánh dấu khu đồi. Hãy hỏi lối vào và giờ đón khách trước khi đi.',
      source: 'https://vietnam.travel/things-to-do/chasing-gold-and-clouds-vietnam%E2%80%99s-best-september-escapes/', checkedAt: '2026-12-23' },
  ]],
  ['hoi-an-chua-cau', [
    { id:'chup-anh', subject: 'Chụp ảnh', text: 'Bạn có thể ngắm và chụp ảnh bên ngoài Chùa Cầu từ đường Trần Phú. Giờ lên cầu và vào gian thờ được tính riêng.',
      source: 'https://danangfantasticity.com/en/cac-cay-cau/chua-cau', checkedAt: '2026-12-23' },
    { id:'di-bo', subject: 'Đi bộ', text: 'Ở phía tây phố cổ, Chùa Cầu nối đường Trần Phú với đường Nguyễn Thị Minh Khai. Bạn có thể ghé cầu khi đi bộ giữa hai phố.',
      source: 'https://hoianheritage.net/vi/di-san-van-hoa/Cau/Chua-Cau-134.html', checkedAt: '2026-12-23' },
  ]],
];
export const visitorNotes = new Map<string, z.infer<typeof note>[]>([
  ...pilotAvailable ? pilotNotes : [],
  ['da-lat', [
    { id:'ben-ho', subject: 'Bên hồ', idea:'Đi bộ ven hồ Xuân Hương', text: 'Đường ven hồ hợp để đi bộ, chạy nhẹ hoặc dừng uống trà.', source: dalat, checkedAt },
    { id:'an-sang', subject: 'Ăn sáng', idea:'Bánh căn ở khu Hòa Bình', text: 'Ở khu Hòa Bình, bạn có thể tìm bánh căn trứng cút ăn buổi sáng.',
      source: 'https://vietnam.travel/node/829', checkedAt },
    { id:'ca-phe', subject: 'Cà phê Tùng và Là Việt', options:[{id:'tung',name:'Cà phê Tùng'},{id:'la-viet',name:'Là Việt'}], idea:'Uống cà phê ở Đà Lạt', text: 'Thử Cà phê Tùng nếu thích không gian xưa, hoặc tìm hiểu cách rang hạt ở Là Việt.', source: dalat, checkedAt },
    { id:'san-may', subject: 'Săn mây', text: 'Nếu muốn ngắm mây trên đồi, hãy dành một buổi riêng trước bình minh. Kiểm tra thời tiết và đường đi trước khi chốt.',
      source: 'https://vietnam.travel/things-to-do/chasing-gold-and-clouds-vietnam%E2%80%99s-best-september-escapes/', checkedAt: '2026-12-23' },
    { id:'cho-o', subject: 'Chỗ ở', text: 'Nếu thích gặp gỡ người địa phương, bạn có thể tìm homestay hoặc nhà nghỉ do người Đà Lạt quản lý.',
      source: 'https://vietnam.travel/things-to-do/8-things-to-do-in-dalat/', checkedAt: '2026-12-23' },
  ]],
  ['hoi-an', [
    { id:'buoi-sang', subject: 'Cao lầu buổi sáng', idea:'Ăn cao lầu ở Hội An', text: 'Đi bộ trong phố cổ trước 9 giờ, ghé bờ sông rồi tìm bánh mì hoặc cao lầu.',
      source: 'https://vietnam.travel/things-to-do/girls-guide-weekend-hoi-an/', checkedAt },
    { id:'ca-phe', subject: 'Cà phê', text: 'Ở Hội An, bạn có thể thử cà phê caramel tại Le Fe hoặc ghé Reaching Out uống trà.',
      source: 'https://vietnam.travel/things-to-do/top-things-to-do-hoi-an/', checkedAt },
    { id:'di-bo', subject: 'Đi bộ', text: 'Khung giờ dành cho người đi bộ và xe không động cơ thay đổi theo tuyến phố và mùa. Xem thông báo trước khi đi.',
      source: hoiAnSource, checkedAt },
    { id:'cho-o', subject: 'Chỗ ở', text: 'Muốn ở gần biển và ghé phố cổ trong ngày, bạn có thể tìm chỗ nghỉ ở Cửa Đại. Nhớ tính thêm thời gian đi lại.',
      source: 'https://vietnam.travel/things-to-do/the-best-ways-to-explore-the-ancient-town-of-hoi-an/', checkedAt: '2026-12-23' },
  ]],
  ['son-tra', [
    { id:'duong-ven-bien', subject: 'Đường ven biển', text: 'Từ đường ven bán đảo, có những đoạn mở ra tầm nhìn rộng ra biển. Chọn điểm dừng trước khi xếp lịch.',
      source: 'https://vietnam.travel/things-to-do/da-nang-among-top-destinations-year-end-holiday-season/', checkedAt: '2026-12-23' },
  ]],
  ['ha-long', [
    { id:'tren-vinh', subject: 'Chèo kayak trên vịnh', idea:'Chèo kayak ở Hạ Long',
      text: 'Muốn ngắm sát chân đảo đá vôi từ thuyền kayak? Trước khi đặt tàu, hãy hỏi tuyến nào có điểm dừng để chèo, dừng ở đâu và bạn có bao lâu trên nước.',
      source: 'https://vietnam.travel/things-to-do/what-to-do-in-ha-long-bay/', checkedAt: '2026-12-23' },
    { id:'banh-cuon-cha-muc', subject: 'Bánh cuốn chả mực', idea:'Thử bánh cuốn chả mực ở Hạ Long',text:'Khi lên bờ, thử bánh cuốn mềm với miếng chả mực chiên còn nóng. Nếu thích ăn chắc bụng hơn, bạn cũng có thể chọn xôi trắng ăn kèm chả. Chọn quán sau khi biết bến về.',
      source:'https://baoquangninh.vn/cha-muc-ha-long-post2124790.html',checkedAt:'2026-12-23' },
  ]],
  ['dai-noi', [
    { id:'dau-tich-trieu-nguyen', subject: 'Dấu tích triều Nguyễn', text: 'Trong khu thành, bạn có thể đi từ các cổng lớn đến cung điện và nơi thờ các vua triều Nguyễn.',
      source: 'https://vietnam.travel/place-to-go/north-central-coast/hue/', checkedAt: '2026-12-23' },
  ]],
  ['thien-mu', [
    { id:'ben-song-huong', subject: 'Bên sông Hương', text: 'Tháp bát giác bảy tầng của chùa nhìn ra sông Hương.',
      source: 'https://vietnam.travel/place-to-go/north-central-coast/hue/', checkedAt: '2026-12-23' },
  ]],
  ['hoa-lo', [
    { id:'lich-su-dia-diem', subject: 'Lịch sử địa điểm', text: 'Nhà tù được xây từ năm 1896 trên đất làng Phụ Khánh. Trại D từng là một trong những khu giam lớn nhất ở đây.',
      source: 'https://hoalo.vn/Articles/7/26/trung-bay-ngoai-troi.html', checkedAt: '2026-12-23' },
  ]],
  ['dinh-doc-lap', [
    { id:'ben-trong-dinh', subject: 'Bên trong Dinh', text: 'Phòng Khánh tiết ở lầu 1, phòng Trình Quốc thư ở lầu 2. Hãy xem sơ đồ tại Dinh để biết khu vực đang mở.',
      source: 'https://dinhdoclap.gov.vn/doan-hoc-sinh-truong-tieu-hoc-minh-dao-tham-quan-di-tich-lich-su-dinh-doc-lap/', checkedAt: '2026-12-23' },
  ]],
  ['bai-sao', [
    { id:'phia-nam-dao', subject: 'Phía nam đảo', text: 'Bãi Sao gần An Thới, phía nam đảo. Bạn có thể xếp các điểm phía nam vào cùng một ngày.',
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

// Catalog pins only. Distances never imply a route or a device location.
export function pinMeters(from:Place,to:Place){
  if(!from.coordinatesSource || !to.coordinatesSource)return;
  for(const xy of [from.coordinates,to.coordinates]){
    if(!xy || !xy.every(Number.isFinite) || Math.abs(xy[0])>90 || Math.abs(xy[1])>180)return;
  }
  return 2*6371000*Math.asin(Math.sqrt(Math.min(1,proximity(from,to))));
}

// Initial direction relative to true north, never a phone heading or road.
export function pinBearing(from:[number,number],to:[number,number]){
  const rad=Math.PI/180;
  const delta=(to[1]-from[1])*rad,a=from[0]*rad,b=to[0]*rad;
  const x=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(delta);
  const y=Math.sin(delta)*Math.cos(b);
  return (Math.round(Math.atan2(y,x)/rad)+360)%360;
}

// Editorial copy describes the view, not a visit by a member. Keys survive reordering.
const leads = new Map([
  ['ha-long','Từ boong tàu, những lớp đảo đá nhạt dần về phía chân trời. Xuống sát mặt nước, thử nhìn qua khe hẹp giữa hai đảo.'],
  ['hoi-an','Khi đèn lồng sáng lên, thử rẽ từ bờ sông vào phố nhỏ. Quay lại vào buổi sớm để nghe mái chèo khua bên những dãy nhà còn im cửa.'],
  ['da-lat','Một bên là mặt hồ, một bên là những con dốc. Đi một đoạn ven nước rồi chọn một góc ngồi nhìn thành phố thức dậy.'],
]);
// Editorial selections target a note, never a purported visit, venue or trending count.
const selections = new Map([
  ['ha-long',{title:'Hạ Long từ mặt nước',topic:'Trên vịnh',noteId:'tren-vinh',order:1}],
  ['hoi-an',{title:'Gợi ý ăn sáng ở Hội An',topic:'Ăn uống',noteId:'buoi-sang',order:2}],
  ['da-lat',{title:'Dạo ven hồ ở Đà Lạt',topic:'Đi bộ',noteId:'ben-ho',order:3}],
  ['cau-dat',{title:'Đón bình minh ở Cầu Đất',topic:'Thiên nhiên',noteId:'san-may',order:4}],
]);
function selection(id:string) {
  const picked=selections.get(id);
  const source=picked && notesFor(id).find(n=>n.id===picked.noteId);
  if(!source || !picked)return;
  return {...picked,subject:source.subject,excerpt:source.text,thumbnail:placeGallery(id).find(photo=>photo.noteId===picked.noteId)?.thumb};
}
export function notesFor(id:string):VisitorNote[] {
  if(process.env.TRIPMATE_VISITOR_NOTES==='off')return [];
  const rows=currentIdeas(id);
  if(rows && edition()?.notes.some(row=>row.place===id))return rows.map(row=>{
    const {id,idea,options,subject,text,source,checkedAt,topic,scope,version}=row;
    return {id,idea,options,subject,text,source,checkedAt,topic,scope,revision:version,photoSrc:storyPhoto(row)?.src};
  });
  return visitorNotes.get(id)??[];
}

export function resolveEditorial(source:{place:string;note:string;choice:string}){
  const place=catalog.get(source.place);
  if(!place || !discoverable(place))return;
  const note=notesFor(source.place).find(n=>n.id===source.note);
  const title=source.choice==='general'?note?.idea:note?.options?.find(o=>o.id===source.choice)?.name;
  if(title)return {title,destination:place.destination};
}

// Opt in only from Explore. Pickers must never treat a mention as a venue.
export function discoverPlaces(query?:string,destination?:string,includeNotes=false,places:ReadonlyMap<string,Place>=catalog) {
  const hits:{priority:number;value:z.infer<typeof discoverySchema>}[]=[];
  const key=searchText(query??'').replaceAll(' ','');
  const input=query??'';
  const intent=includeNotes && key?tripIntent(input,[...places.values()].filter(discoverable).map(p=>p.destination)):undefined;
  // “ở” can be part of a noun or introduce a city. Keep this distinction
  // before matching against accent-folded travel subjects.
  const market=/(?:^|\s)chợ(?:\s|$)/iu.test(input.normalize('NFC'));
  const lodging=!market && intent?.subject==='cho' && /\bcho o\b/.test(travelText(input));
  if(intent && (intent.locations.length>1 || intent.days!==undefined || intent.max!==undefined))return [];
  if(intent?.near){
    // A relative request needs one exact public anchor. A city, an
    // approximate mention, or the user's device location cannot stand in.
    const near=intent.parts.filter(p=>p.kind==='near');
    if(near.length!==1)return [];
    const scope=intent.locations[0];
    const rows=[...places.values()].filter(p=>discoverable(p) && (!scope || p.destination===scope) &&
      (!destination || destination===p.destination || destination===p.region));
    // Resolve a full landmark name before removing area words. A city can
    // be part of the venue itself, including in a local-language alias.
    const [before,after]=travelText(input).split(/\bgan\b/).map(part=>part.trim());
    // A cafe can list the nearby lake as a search alias. A canonical
    // landmark wins over such mentions, and ambiguous aliases fail closed.
    const named=after ? rows.filter(p=>travelText(p.name)===after) : [];
    const exact=named.length || !after ? named : rows.filter(p=>p.aliases?.some(name=>travelText(name)===after));
    if(exact.length>1)return [];
    const anchors=exact.length ? exact : rows.filter(p=>{
      const name=travelText(p.name);
      return intent.subject===name || intent.subject.endsWith(' '+name);
    }).sort((a,b)=>b.name.length-a.name.length);
    if(!anchors.length || anchors.length>1 && travelText(anchors[0].name)===travelText(anchors[1].name))return [];
    const anchor=anchors[0];
    const subject=exact.length ? tripIntent(before,rows.map(p=>p.destination)).subject
      : intent.subject.slice(0,-travelText(anchor.name).length).trim();
    const local={...intent,near:false,subject,locations:[anchor.destination]};
    for(const place of rows){
      if(place.id===anchor.id || place.destination!==anchor.destination || venueScore(place,local,subject)===undefined)continue;
      if(/\bquan an\b/.test(searchText(input)) && travelText(place.name).startsWith('cho '))continue;
      const meters=pinMeters(place,anchor);
      if(meters===undefined || meters>2000)continue;
      const lead='Cách ghim '+anchor.name+' khoảng '+Math.round(meters).toLocaleString('vi-VN')+' m theo đường thẳng.';
      const bearing=meters>=1 && anchor.coordinates && place.coordinates?pinBearing(anchor.coordinates,place.coordinates):undefined;
      hits.push({priority:meters,value:{...place,lead,nearby:{anchor:anchor.name,origin:{id:anchor.id,photo:anchor.photo,coordinates:anchor.coordinates},meters:Math.round(meters),bearing}}});
    }
    return hits.sort((a,b)=>a.priority-b.priority).map(hit=>hit.value);
  }
  for(const place of places.values()){
    if(intent?.locations.length && !intent.locations.includes(place.destination))continue;
    if(!discoverable(place) || (destination && place.destination!==destination && place.region!==destination))continue;
    const pin=place.id.startsWith('vn-');
    const score=intent?venueScore(place,intent,input):undefined;
    if(intent?.rain && score===undefined)continue;
    if(pin){
      if(intent?score===undefined:!matchesVenueName(place,input))continue;
      // Exact venue names lead. Area tags follow focused editorial answers.
      const priority=score===undefined?2:score===0?-1:score+2;
      const lead=intent && /^(?:di )?tam bien$/.test(intent.subject)
        ?'Chỉ có vị trí bãi biển, chưa có thông tin về điều kiện tắm hôm nay.':pinLeads.get(place.id);
      hits.push({priority,value:includeNotes?{...place,lead}:place});
      continue;
    }
    const names=[place.name,place.destination,...place.aliases??[]];
    const direct=!key || (score!==undefined && (!intent?.subject || intent.rain || travelText(place.name).startsWith(intent.subject+' ') || place.aliases?.some(a=>travelText(a)===intent.subject))) || (intent && !intent.subject && intent.locations.length===1) ||
      (intent && !!intent.subject && [place.name,...place.aliases??[]].some(name=>travelText(name)===intent.subject)) ||
      matchesSearch(query!,...names,place.name+' '+place.destination,place.category+' '+place.destination,
      place.destination+' '+place.category,...includeNotes?[place.category,place.region]:[]);
    const candidates=!direct && intent?notesFor(place.id).flatMap(n=>{
      const subject=lodging?'cho o':intent.subject;
      const main=[n.subject,n.idea??'',...n.options?.map(o=>o.name)??[]];
      const exact=!!subject && main.some(s=>travelText(s)===subject);
      // Diacritic-insensitive Vietnamese search conflates “chợ” and “chỗ”.
      // A marked request for a market should not return a lodging suggestion.
      if(market &&
        !/(?:^|[^\p{L}])chợ(?:[^\p{L}]|$)/iu.test([...main,n.text].join(' ').normalize('NFC')))return [];
      const primary=exact || matchesTravelSubject(subject,...main);
      // A dedicated venue article carries its own address. Prefer it over
      // a list that contains the same venue as just one of several options.
      const dedicated=!!subject && !n.options?.length && (travelText(n.subject)===subject ||
        travelText(n.subject).startsWith(subject+' ') && matchesTravelSubject(subject,n.idea??''));
      if(!primary && !matchesSearch(input,n.subject,n.text) && !matchesTravelSubject(subject,n.text,...main))return [];
      const words=n.text.match(/[\p{L}\p{N}]+/gu)??[];
      const length=subject.split(' ').length;
      const index=words.findIndex((_,i)=>travelText(words.slice(i,i+length).join(' '))===subject);
      const mention=!primary && index>=0?words.slice(index,index+length).join(' '):undefined;
      return [{note:mention?{...n,mention}:n,priority:dedicated?-1:exact?0:primary?1:2}];
    }).sort((a,b)=>a.priority-b.priority || a.note.id.localeCompare(b.note.id)):[];
    const match=candidates.length?withVenues(candidates[0].note,place,places):undefined;
    if(!direct && !match)continue;
    const equals=(value:string)=>!!includeNotes && !!key && searchText(value).replaceAll(' ','')===key;
    const exact=[place.name,...place.aliases??[]].some(equals);
    // On a city query prefer the editorial introduction, never a venue sorted first by ID.
    const overview=equals(place.destination) && leads.has(place.id);
    hits.push({priority:match?(match.mention?5:candidates[0].priority+1):exact?0:overview?1:2,value:includeNotes?{...place,lead:process.env.TRIPMATE_VISITOR_NOTES!=='off'?leads.get(place.id)??notesFor(place.id)[0]?.text:undefined,feature:selection(place.id),match}:place});
  }
  return hits.sort((a,b)=>a.priority-b.priority || a.value.id.localeCompare(b.value.id)).map(hit=>hit.value);
}

export function placeDetail(place: Place,visible:ReadonlyMap<string,Place>=catalog): z.infer<typeof detailSchema> {
  if (process.env.TRIPMATE_VISITOR_NOTES === 'off') return place;
  const sameArea = [...catalog.values()].filter(other => discoverable(other) && other.id !== place.id &&
    other.destination === place.destination && other.region === place.region)
    .sort((a,b) => proximity(place,a) - proximity(place,b) || a.id.localeCompare(b.id))
    .slice(0,3).map(({id, name}) => ({id, name}));
  const notes=notesFor(place.id).map(item=>withVenues(item,place,visible));
  const gallery=process.env.TRIPMATE_PLACE_GALLERY==='off'?[]:placeGallery(place.id,editionEnabled()).filter(image=>!editionEnabled() || !image.noteId ||
    notes.some(n=>n.id===image.noteId && n.photoSrc===image.src));
  return { ...place,gallery,lead:leads.get(place.id)??pinLeads.get(place.id),notes,sameArea };
}
