import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { WorkspaceRoutes } from './App';
import { useWorkspace } from './state/workspace';

it('places community before today in the adaptive navigation', () => {
  const html = renderToStaticMarkup(<MemoryRouter initialEntries={['/community']}><WorkspaceRoutes /></MemoryRouter>);
  expect(html).toContain('<h1>Cộng đồng</h1>');
  expect(html.indexOf('aria-label="Cộng đồng"')).toBeLessThan(html.indexOf('aria-label="Hôm nay"'));
});

it('clears private drafts when the actor changes', () => {
  const { setActor, update } = useWorkspace.getState();
  setActor('first');
  update('savedSelection', ['place']);
  update('explore', { query: 'Hội An', destination: 'quang-nam', filter: 'guide', scrollTop: 120 });
  setActor('first');
  expect(useWorkspace.getState().savedSelection).toEqual(['place']);
  setActor('second');
  expect(useWorkspace.getState().savedSelection).toEqual([]);
  expect(useWorkspace.getState().explore.query).toBe('');
});
