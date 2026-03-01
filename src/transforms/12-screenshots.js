/**
 * Transform 12: Screenshots
 *
 * Patterns:
 *   await driver.takeScreenshot()                       → await page.screenshot()
 *   await driver.takeScreenshot().then(data => ...)     → page.screenshot({ path: '...' })
 *   await el.takeScreenshot()                           → await el.screenshot()
 */

const jscodeshift = require('jscodeshift');
const { isDriverExpression, driverExprToPageExpr } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // driver.takeScreenshot() → page.screenshot()
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'takeScreenshot' },
      },
    })
    .forEach((p) => {
      const obj = p.node.callee.object;
      if (isDriverExpression(obj)) {
        const pageExpr = driverExprToPageExpr(j, obj);
        p.node.callee = j.memberExpression(pageExpr, j.identifier('screenshot'));
      } else {
        // element screenshot
        p.node.callee.property.name = 'screenshot';
      }
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '12-screenshots', run };
