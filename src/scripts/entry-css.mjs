import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import postcss from 'postcss';

// Only the entry and sign-in shell need this subset. Keep tokens, resets,
// accessibility, form controls, dialogs and their nested rules in source
// order. The workspace continues to use Vite's original stylesheet.
const entryClass = /\.tm-(?:auth|guest|photo-origin|brand|wordmark|button|primary|text-button|icon-button|form|actions|inline-action|language|password|google|or\b|reset|otp|sample|trip-sample|route-menu|action-menu|dialog|modal|static-panel|screen|page-header|message|spinner|loading|stack|muted|chip|error|alert|notice|status|link|field|input|divider|control|check|glass|sr-only)/;
export async function entryShell(out, shell) {
  const link = shell.match(/<link rel="stylesheet" crossorigin href="\/(assets\/index-[\w-]+\.css)">/);
  assert(link, 'Missing Vite entry stylesheet');
  const full = await readFile(join(out, link[1]), 'utf8');
  const tree = postcss.parse(full);
  tree.walkRules(rule => {
    // Keep the complete rule when any selector may affect a shared control.
    if (rule.parent.type === 'rule') return;
    const workspaceOnly = rule.selectors.every(selector => {
      const first = selector.match(/\.tm-[\w-]+/)?.[0];
      return first && !entryClass.test(first);
    });
    if (workspaceOnly) rule.remove();
  });
  tree.walkAtRules(rule => {
    if (rule.nodes?.length === 0) rule.remove();
  });
  // Keep the first guest link in place until the real sign-in form mounts.
  const css = tree.toString()+
    'html:not([data-new-visitor]) [data-public-entry]{display:none}'+
    '[data-public-entry] .tm-auth-title{min-height:44px}'+
    '@media(min-width:1024px){[data-public-entry] .tm-auth-form>p{min-height:33.75rem}}';
  for (const selector of ['.tm-auth-form','.tm-guest-start','.tm-action-menu-panel','.tm-otp','.tm-dialog','.tm-sample-browser']) {
    assert(css.includes(selector), 'Missing entry style '+selector);
  }
  assert(css.length < full.length * .65, 'Entry styles exceed budget');
  const path = 'assets/entry-' + createHash('sha256').update(css).digest('hex').slice(0,16) + '.css';
  await writeFile(join(out, path), css);
  return shell.replace(link[0], '<link rel="stylesheet" crossorigin href="/'+path+'" data-workspace-css="/'+link[1]+'">');
}
