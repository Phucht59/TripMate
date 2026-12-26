import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { english } from './english';

function unwrap(node: ts.Expression): ts.Expression {
  while (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) {
    node = node.expression;
  }
  return node;
}

// A missing key falls back to Vietnamese. Check each static branch, including
// the error and empty states that won't necessarily appear in a browser run.
it('has English copy for literal translation keys in the web app', () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const missing: string[] = [];
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!/\.tsx?$/.test(file) || /\.(test|spec)\./.test(file)) continue;
    const source = readFileSync(join(root, file), 'utf8');
    if (!/\b(?:t|translate|new Error)\s*\(/.test(source) && file !== join('lib', 'api.ts')) continue;
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
    // State labels and failure reasons are often selected with t(labels[id]).
    // Restrict the lookup to local constant maps, never member or place data.
    const maps = new Map<string, ts.ObjectLiteralExpression>();
    for (const statement of tree.statements) {
      if (!ts.isVariableStatement(statement) || !(statement.declarationList.flags & ts.NodeFlags.Const)) continue;
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
        const value = unwrap(declaration.initializer);
        if (ts.isObjectLiteralExpression(value)) maps.set(declaration.name.text, value);
      }
    }

    function check(expression: ts.Expression) {
      const key = unwrap(expression);
      if (ts.isStringLiteralLike(key)) {
        if (!Object.hasOwn(english, key.text) || !english[key.text].trim()) {
          const { line } = tree.getLineAndCharacterOfPosition(key.getStart(tree));
          missing.push(`${file}:${line + 1} ${key.text}`);
        }
      } else if (ts.isConditionalExpression(key)) {
        check(key.whenTrue);
        check(key.whenFalse);
      } else if (ts.isElementAccessExpression(key)) {
        const target = unwrap(key.expression);
        const map = ts.isIdentifier(target) ? maps.get(target.text) : target;
        if (map && ts.isObjectLiteralExpression(map)) {
          for (const entry of map.properties) {
            if (ts.isPropertyAssignment(entry) && ts.isStringLiteralLike(entry.initializer)) check(entry.initializer);
          }
        }
      } else if (ts.isBinaryExpression(key) && [
        ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken,
      ].includes(key.operatorToken.kind)) {
        if (key.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken) check(key.left);
        check(key.right);
      }
    }
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
          ['t', 'translate'].includes(node.expression.text) && node.arguments[0]) {
        check(node.arguments[0]);
      }
      // Message renders error.message dynamically. Only match user-facing
      // Vietnamese literals, not internal codes or library errors.
      if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Error') {
        const copy = node.arguments?.[0];
        if (copy && ts.isStringLiteralLike(copy) && /[À-ỹ]/u.test(copy.text)) check(copy);
      }
      ts.forEachChild(node, visit);
    }
    if (file === join('lib', 'api.ts')) {
      for (const entry of maps.get('deliberatelyEmpty')?.properties ?? []) {
        if (ts.isPropertyAssignment(entry)) check(entry.initializer);
      }
    }
    visit(tree);
  }
  expect(missing).toEqual([]);
});
