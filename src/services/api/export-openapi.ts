import { readFile, writeFile } from 'node:fs/promises';
import { openApiConfig } from '@tripmate/api-contract';
import app from './index.ts';

const document = JSON.stringify(app.getOpenAPI31Document(openApiConfig), null, 2) + '\n';
const target = new URL('../../packages/api-contract/openapi.json', import.meta.url);

if (process.argv.includes('--check')) {
  if (await readFile(target, 'utf8') !== document) throw new Error('Regenerate the shared OpenAPI contract');
} else {
  await writeFile(target, document);
}
