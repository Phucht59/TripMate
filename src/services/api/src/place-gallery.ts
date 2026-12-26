import { z } from '@hono/zod-openapi';
import { placeSchema } from './catalog.ts';

// Only editorial photos reviewed for reuse here. Post and group grants never imply this grant.
export const galleryImage = z.object({
  id:z.string(),src:z.string(),thumb:z.string(),caption:z.string(),
  scope:z.enum(['here','area']),noteId:z.string().optional(),
  credit:placeSchema.shape.photoCredit.extend({licenseUrl:z.url().optional()}),
});
const photos:(z.infer<typeof galleryImage> & {place:string})[] = [
  {
    place: 'ha-long',
    id: 'rock',
    caption: 'Vách đá nhìn từ thuyền kayak',
    scope: 'here',
    noteId: 'tren-vinh',
    src: '/assets/catalog/m6-rock.webp',
    thumb: '/assets/catalog/m6-rock-thumb.webp',
    credit: {
      title: 'Kayaking in Ha Long Bay.jpg',
      author: 'Radek Kucharski',
      license: 'CC BY 2.0',
      url: 'https://commons.wikimedia.org/wiki/File:Kayaking_in_Ha_Long_Bay.jpg',
      licenseUrl: 'https://creativecommons.org/licenses/by/2.0/'
    }
  },
  {
    place: 'ha-long',
    id: 'boat',
    caption: 'Thuyền đánh cá ở Cửa Vạn',
    scope: 'here',
    src: '/assets/catalog/m6-boat.webp',
    thumb: '/assets/catalog/m6-boat-thumb.webp',
    credit: {
      title: 'Local Fishing Boat.jpg',
      author: 'David Stanley',
      license: 'CC BY 4.0',
      url: 'https://commons.wikimedia.org/wiki/File:Local_Fishing_Boat.jpg',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/'
    }
  },
  {
    place: 'ha-long',
    id: 'cha-muc',
    caption: 'Bánh cuốn chả mực ở Hạ Long',
    scope: 'area',
    noteId: 'banh-cuon-cha-muc',
    src: '/assets/catalog/m6-cha-muc.webp',
    thumb: '/assets/catalog/m6-cha-muc-thumb.webp',
    credit: {
      title: 'Banh-cuon-cha-muc-ha-long.jpg',
      author: 'Lonnaemmittin163',
      license: 'CC BY-SA 4.0',
      url: 'https://commons.wikimedia.org/wiki/File:Banh-cuon-cha-muc-ha-long.jpg',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
    }
  },
  {
    place: 'hoi-an',
    id: 'cao-lau',
    caption: 'Một bát cao lầu ở Hội An',
    scope: 'area',
    noteId: 'buoi-sang',
    src: '/assets/catalog/m6-cao-lau.webp',
    thumb: '/assets/catalog/m6-cao-lau-thumb.webp',
    credit: {
      title: 'Cao Lau Hoi An.JPG',
      author: 'Dragfyre',
      license: 'CC BY-SA 3.0',
      url: 'https://commons.wikimedia.org/wiki/File:Cao_Lau_Hoi_An.JPG',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/'
    }
  },
  {
    place: 'hoi-an',
    id: 'thu-bon',
    caption: 'Bình minh trên sông Thu Bồn',
    scope: 'here',
    src: '/assets/catalog/m6-thu-bon.webp',
    thumb: '/assets/catalog/m6-thu-bon-thumb.webp',
    credit: {
      title: 'Hoi An at sunrise 5.jpg',
      author: 'Christophe95',
      license: 'CC BY-SA 4.0',
      url: 'https://commons.wikimedia.org/wiki/File:Hoi_An_at_sunrise_5.jpg',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/'
    }
  },
  {
    place: 'da-lat',
    id: 'morning',
    caption: 'Hồ Xuân Hương buổi sớm',
    scope: 'here',
    noteId: 'ben-ho',
    src: '/assets/catalog/m6-morning.webp',
    thumb: '/assets/catalog/m6-morning-thumb.webp',
    credit: {
      title: 'Xuan Huong Lake 08.jpg',
      author: 'Diane Selwyn',
      license: 'Public domain',
      url: 'https://commons.wikimedia.org/wiki/File:Xuan_Huong_Lake_08.jpg'
    }
  }
];
export function placeGallery(id:string,inventory=false) {
  if(!inventory && process.env.TRIPMATE_PLACE_GALLERY==='off')return [];
  return photos.filter(photo=>photo.place===id).map(photo=>{
    const noteId=inventory?(photo.id==='boat'?'cua-van':photo.id==='thu-bon'?'ben-do':photo.noteId):photo.noteId;
    return galleryImage.parse(noteId?{...photo,noteId}:photo);
  });
}
