import { afterEach, expect, it, vi } from 'vitest';
import { feedPlacesRepresentation } from '@tripmate/api-contract/social';
import { createAuthority } from '../index.ts';

afterEach(() => vi.unstubAllEnvs());

it('projects exactly the ordered directory for Community without changing searches, cursors or full cards', async () => {
  vi.stubEnv('TRIPMATE_ADMIN', 'off');
  const app = createAuthority({ publicBrowsing: true });
  const url = '/v1/places';
  const prefer = { headers: { Accept: feedPlacesRepresentation } };
  const response = await app.request(url, prefer);
  expect(response.status).toBe(200);
  expect(response.headers.get('content-type')).toContain(feedPlacesRepresentation);
  expect(response.headers.get('vary')).toMatch(/\bAccept\b/i);
  const preview = await response.json();
  expect(preview.nextCursor).toBeNull();
  const catalog = [];
  let page = await (await app.request(url)).json();
  expect(page.nextCursor).toBeTruthy();
  expect(page.items[0]).toHaveProperty('photoCredit');
  const second = url + '?cursor=' + encodeURIComponent(page.nextCursor);
  for (;;) {
    catalog.push(...page.items);
    if (!page.nextCursor) break;
    page = await (await app.request(url + '?cursor=' + encodeURIComponent(page.nextCursor))).json();
  }
  expect(preview.items).toEqual(catalog.map(({ id, name, category, photo, coordinates, destination, region, country, countryCode, timezone }) =>
    ({ id, name, category, photo, coordinates, destination, region, country, countryCode, timezone })));
  expect(JSON.stringify(preview.items).length).toBeLessThan(JSON.stringify(catalog).length / 2);
  for (const path of [second, url+'?query=dalat', url+'?discovery=1', url+'?destination=Hue']) {
    const ordinary = await app.request(path);
    const requested = await app.request(path, prefer);
    expect(ordinary.status).toBe(200);
    expect(requested.headers.get('content-type')).toBe(ordinary.headers.get('content-type'));
    expect(await requested.json()).toEqual(await ordinary.json());
  }
});
