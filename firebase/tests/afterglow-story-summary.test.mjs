import assert from 'node:assert/strict';
import { test } from 'node:test';
import { storySummary } from '../publish-b09.mjs';

test('story summary normalizes whitespace without splitting grapheme clusters', () => {
  assert.equal(storySummary('  Xin\n  chào  '), 'Xin chào');
  assert.equal(storySummary('a'.repeat(180)), 'a'.repeat(180));
  assert.equal(storySummary('a'.repeat(181)), 'a'.repeat(180) + '…');
  assert.equal(storySummary('a'.repeat(179) + 'e\u0301'), 'a'.repeat(179) + '…');
  assert.equal(storySummary('a'.repeat(178) + 'e\u0301'), 'a'.repeat(178) + 'e\u0301');
  assert.equal(storySummary('a'.repeat(179) + '👩‍👩‍👧‍👦'), 'a'.repeat(179) + '…');
  assert.equal(storySummary('🧭'.repeat(200)), '🧭'.repeat(180) + '…');
});
