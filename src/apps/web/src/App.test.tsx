import { renderToReadableStream } from 'react-dom/server';
import { expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceRoutes } from './App';
import { useWorkspace } from './state/workspace';

it('places community before today in the adaptive navigation', async () => {
  const stream = await renderToReadableStream(<MemoryRouter initialEntries={['/community']}><WorkspaceRoutes /></MemoryRouter>);
  await stream.allReady;
  const html = await new Response(stream).text();
  expect(html).toContain('aria-label="Cộng đồng"');
  expect(html).toContain('aria-label="Hôm nay"');
  expect(html).toContain('<h1>Cộng đồng</h1>');
  expect(html.indexOf('aria-label="Cộng đồng"')).toBeLessThan(html.indexOf('aria-label="Hôm nay"'));
});

it('clears private drafts when the actor changes', () => {
  const { setActor, update } = useWorkspace.getState();
  setActor('first');
  update('savedSelection', ['place']);
  update('explore', { query: 'Hội An', destination: 'quang-nam', filter: 'guide', interest:'Thiên nhiên', guideBudget:2000000, filtersLeft: 52, placesLeft: 210, scrollTop: 120 });
  setActor('first');
  expect(useWorkspace.getState().savedSelection).toEqual(['place']);
  setActor('second');
  expect(useWorkspace.getState().savedSelection).toEqual([]);
  expect(useWorkspace.getState().explore).toMatchObject({ query: '', interest:'', guideBudget:0, filtersLeft: 0, placesLeft: 0, scrollTop: 0 });
});
