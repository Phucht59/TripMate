const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('../firebase/node_modules/sharp');

async function main() {
  const crops = JSON.parse(await fs.readFile(process.argv[2], 'utf8'));
  for (const crop of crops) {
    await fs.mkdir(path.dirname(crop.output), { recursive: true });
    await sharp(crop.input).extract(crop.region).png().toFile(crop.output);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
