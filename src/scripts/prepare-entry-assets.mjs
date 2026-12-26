// Regenerate the checked-in small sizes from the approved artwork.
// The full-size images remain available for albums and home-screen icons.
// The web wordmark uses the existing Afterglow OFL font, subset with
// python -m fontTools.subset packages/design-tokens/assets/type/AfterglowSans.ttf --text=TripMate --flavor=woff2 --output-file=apps/web/src/wordmark.woff2 --no-recalc-timestamp
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const base = 'apps/web/public/assets';
await sharp(base+'/brand/approved-app-icon.png').resize(64,64)
  .png({compressionLevel:9}).toFile(base+'/brand/favicon-64.png');
await sharp(base+'/catalog/hoi-an-evening.webp').resize(1080)
  .webp({quality:76}).toFile(base+'/catalog/hoi-an-evening-mobile.webp');
await mkdir(base+'/catalog/cards',{recursive:true});
for (const pin of ['son-tra','da-lat','dai-noi','hoi-an','hoa-lo','bai-sao','dinh-doc-lap']) {
  await sharp(base+'/catalog/'+pin+'.webp').resize(176,176)
    .webp({quality:78}).toFile(base+'/catalog/cards/'+pin+'.webp');
}
