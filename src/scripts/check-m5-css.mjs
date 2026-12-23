// One-off comparison of the web token migration against its Git baseline.
// Run in src at the migration commit. Uses the parser in the locked Vite tree.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';

const base = '1541ed1a';
const read = file => readFileSync(file, 'utf8');
const sheet = file => postcss.parse(read(file));
const paths = [...read('apps/web/src/main.tsx').matchAll(/import '\.\/(.*?\.css)'/g)]
  .map(match => 'apps/web/src/' + match[1]);
assert.equal(paths.length, 15);

const values = new Map();
const sources = paths.map(file => [file, sheet(file)]);
for (const css of [sheet('packages/design-tokens/tokens.web.css'), ...sources.map(([, css]) => css)]) {
  css.walkDecls(/^--tm-/, decl => {
    const found = values.get(decl.prop) ?? [];
    found.push(decl);
    values.set(decl.prop, found);
  });
}

const byProperty = {};
const byFile = {};
const added = [];
let declarations = 0;
for (const [file, source] of sources) {
  const after = source.clone();
  const before = postcss.parse(execFileSync('git', ['show', base + ':src/' + file], { encoding: 'utf8' }));
  const previous = [];
  before.walkDecls(decl => { previous.push(decl); });
  let index = 0;
  byFile[file] = 0;
  after.walkDecls(decl => {
    if (/^--tm-weight-(regular|medium|semibold|bold)$/.test(decl.prop)) {
      assert.equal(decl.parent.selector, ':root');
      added.push(decl.prop);
      decl.remove();
      return;
    }
    const old = previous[index++];
    assert.equal(decl.prop, old.prop);
    if (decl.value === old.value) return;
    const alias = /^var\((--tm-[\w-]+)\)$/.exec(decl.value)?.[1];
    assert(alias, file + ': unexpected new value ' + decl.value);
    const defs = values.get(alias);
    assert.equal(defs?.length, 1, 'Missing or shadowed ' + alias);
    const definition = defs[0];
    assert.equal(definition.parent.parent.type, 'root');
    assert(definition.parent.selectors.includes(':root'));
    const normalize = value => value.replace(/^0\./, '.');
    assert.equal(normalize(definition.value), normalize(old.value), file + ' ' + alias);
    byProperty[decl.prop] = (byProperty[decl.prop] ?? 0) + 1;
    byFile[file]++;
    decl.value = old.value;
  });
  declarations += index;
  assert.equal(index, previous.length);
  // Compare selectors, media queries, order, importance and all other source text.
  const normalize = css => css.toString().replaceAll('\r\n', '\n');
  assert(normalize(after) === normalize(before), file + ': other changes');
}
assert.equal(new Set(added).size, 4);
console.log(JSON.stringify({base, declarations, added, byProperty, byFile,
  replacements: Object.values(byFile).reduce((a,b) => a + b, 0)}, null, 2));
