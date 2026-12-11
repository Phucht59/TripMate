import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { App } from './App';

it('renders the TripMate app entry point', () => {
  expect(renderToStaticMarkup(<App />)).toContain('TripMate');
});
