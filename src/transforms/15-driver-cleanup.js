/**
 * Transform 15: Driver Cleanup
 *
 * Removes Selenium WebDriver setup/teardown boilerplate that is no longer needed
 * in Playwright (the test runner manages the browser lifecycle).
 *
 * Removed patterns:
 *   let/const/var driver = await new Builder().forBrowser('chrome').build()
 *   let/const/var driver = await new Builder().withCapabilities({}).build()
 *   driver = await new Builder().forBrowser('chrome').build()  (assignment, not decl)
 *   await driver.quit()
 *   driver.quit()
 *   await driver.close()   (in teardown context)
 *
 * Warns on remaining 'driver' / 'browser' identifiers after cleanup.
 */

const jscodeshift = require('jscodeshift');
const { DRIVER_NAMES } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

/** True if node is a Builder().…build() call chain */
function isBuilderBuildCall(node) {
  if (!node) return false;
  // Unwrap await
  if (node.type === 'AwaitExpression') node = node.argument;
  if (!node || node.type !== 'CallExpression') return false;
  // Walk the chain looking for .build()
  let cur = node;
  let foundBuild = false;
  while (cur && cur.type === 'CallExpression') {
    const method = cur.callee?.property?.name;
    if (method === 'build') { foundBuild = true; break; }
    cur = cur.callee?.object;
  }
  if (!foundBuild) return false;
  // Also check for Builder() somewhere in the chain
  let hasBuild = false;
  cur = node;
  while (cur) {
    if (cur.type === 'NewExpression' && cur.callee?.name === 'Builder') { hasBuild = true; break; }
    if (cur.type === 'CallExpression') { cur = cur.callee?.object; } else break;
  }
  return hasBuild;
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. Remove: let driver = await new Builder()…build() ─────────────
  root
    .find(j.VariableDeclaration)
    .filter((p) => {
      return p.node.declarations.some((decl) => {
        const id = decl.id;
        if (!id || id.type !== 'Identifier' || !DRIVER_NAMES.has(id.name)) return false;
        return isBuilderBuildCall(decl.init);
      });
    })
    .remove();

  // ── 2. Remove: driver = await new Builder()…build()  (assignment stmts) ─
  root
    .find(j.ExpressionStatement, { expression: { type: 'AssignmentExpression' } })
    .filter((p) => {
      const { left, right } = p.node.expression;
      if (!left || left.type !== 'Identifier' || !DRIVER_NAMES.has(left.name)) return false;
      return isBuilderBuildCall(right);
    })
    .remove();

  // ── 3. Remove: await driver.quit() / driver.quit() ─────────────────
  root
    .find(j.ExpressionStatement)
    .filter((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      return (
        expr?.type === 'CallExpression' &&
        expr.callee?.type === 'MemberExpression' &&
        expr.callee.property?.name === 'quit' &&
        expr.callee.object?.type === 'Identifier' &&
        DRIVER_NAMES.has(expr.callee.object?.name)
      );
    })
    .remove();

  // ── 4. Warn on any remaining driver / browser identifiers ─────────────
  DRIVER_NAMES.forEach((name) => {
    const refs = root.find(j.Identifier, { name }).size();
    if (refs > 0) {
      warnings.push(
        `driver-cleanup: "${name}" still referenced ${refs} time(s) in ${filePath} — ` +
          `possible unconverted Selenium call`
      );
    }
  });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '15-driver-cleanup', run };
