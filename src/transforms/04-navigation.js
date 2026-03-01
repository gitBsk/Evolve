/**
 * Transform 04: Navigation
 *
 * Converts Selenium navigation APIs to Playwright equivalents.
 *
 * Patterns:
 *   driver.get(url)                  → page.goto(url)
 *   driver.navigate().to(url)        → page.goto(url)
 *   driver.navigate().back()         → page.goBack()
 *   driver.navigate().forward()      → page.goForward()
 *   driver.navigate().refresh()      → page.reload()
 *   driver.getCurrentUrl()           → page.url()
 *   driver.getTitle()                → page.title()
 *   driver.getPageSource()           → page.content()
 *   driver.manage().window().setSize → page.setViewportSize({ width, height })
 *   driver.manage().window().maximize() → page.setViewportSize({ width: 1920, height: 1080 })
 */

const jscodeshift = require('jscodeshift');
const {
  isDriverExpression,
  driverExprToPageExpr,
} = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

/** Check node is driverExpr.prop() */
function isDriverMethod(node, method) {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    node.callee.property.name === method &&
    isDriverExpression(node.callee.object)
  );
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. driver.get(url) → page.goto(url) ──────────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => isDriverMethod(p.node, 'get'))
    .filter((p) => {
      // Make sure it's not driver.manage().get(…) etc.
      const arg = p.node.arguments && p.node.arguments[0];
      return arg !== undefined;
    })
    .forEach((p) => {
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('goto'));
    });

  // ── 2. driver.navigate().to(url) → page.goto(url) ────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'to' },
      },
    })
    .filter((p) => {
      const obj = p.node.callee.object;
      return (
        obj.type === 'CallExpression' &&
        obj.callee.type === 'MemberExpression' &&
        obj.callee.property.name === 'navigate' &&
        isDriverExpression(obj.callee.object)
      );
    })
    .forEach((p) => {
      const driverExpr = p.node.callee.object.callee.object;
      const pageExpr = driverExprToPageExpr(j, driverExpr);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('goto'));
    });

  // ── 3. driver.navigate().back() → page.goBack() ──────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'back' },
      },
    })
    .filter((p) => {
      const obj = p.node.callee.object;
      return (
        obj.type === 'CallExpression' &&
        obj.callee.type === 'MemberExpression' &&
        obj.callee.property.name === 'navigate' &&
        isDriverExpression(obj.callee.object)
      );
    })
    .forEach((p) => {
      const driverExpr = p.node.callee.object.callee.object;
      const pageExpr = driverExprToPageExpr(j, driverExpr);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('goBack'));
      p.node.arguments = [];
    });

  // ── 4. driver.navigate().forward() → page.goForward() ────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'forward' },
      },
    })
    .filter((p) => {
      const obj = p.node.callee.object;
      return (
        obj.type === 'CallExpression' &&
        obj.callee.type === 'MemberExpression' &&
        obj.callee.property.name === 'navigate' &&
        isDriverExpression(obj.callee.object)
      );
    })
    .forEach((p) => {
      const driverExpr = p.node.callee.object.callee.object;
      const pageExpr = driverExprToPageExpr(j, driverExpr);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('goForward'));
      p.node.arguments = [];
    });

  // ── 5. driver.navigate().refresh() → page.reload() ───────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'refresh' },
      },
    })
    .filter((p) => {
      const obj = p.node.callee.object;
      return (
        obj.type === 'CallExpression' &&
        obj.callee.type === 'MemberExpression' &&
        obj.callee.property.name === 'navigate' &&
        isDriverExpression(obj.callee.object)
      );
    })
    .forEach((p) => {
      const driverExpr = p.node.callee.object.callee.object;
      const pageExpr = driverExprToPageExpr(j, driverExpr);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('reload'));
      p.node.arguments = [];
    });

  // ── 6. driver.getCurrentUrl() → page.url() ───────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => isDriverMethod(p.node, 'getCurrentUrl'))
    .forEach((p) => {
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      // page.url() is synchronous — strip surrounding await if any
      p.node.callee = j.memberExpression(pageExpr, j.identifier('url'));
      p.node.arguments = [];
    });

  // Remove await from await page.url()
  root
    .find(j.AwaitExpression, {
      argument: {
        type: 'CallExpression',
        callee: {
          type: 'MemberExpression',
          property: { type: 'Identifier', name: 'url' },
        },
      },
    })
    .filter((p) => {
      const obj = p.node.argument.callee.object;
      return obj.type === 'Identifier' && obj.name === 'page';
    })
    .forEach((p) => {
      p.replace(p.node.argument);
    });

  // ── 7. driver.getTitle() → page.title() ──────────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => isDriverMethod(p.node, 'getTitle'))
    .forEach((p) => {
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('title'));
      p.node.arguments = [];
    });

  // ── 8. driver.getPageSource() → page.content() ───────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => isDriverMethod(p.node, 'getPageSource'))
    .forEach((p) => {
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('content'));
      p.node.arguments = [];
    });

  // ── 9. driver.manage().window().setSize(w, h) → page.setViewportSize({ width: w, height: h }) ──
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'setSize' },
      },
    })
    .filter((p) => {
      const obj = p.node.callee.object;
      if (obj.type !== 'CallExpression') return false;
      const innerCallee = obj.callee;
      if (!innerCallee || innerCallee.property?.name !== 'window') return false;
      return true;
    })
    .forEach((p) => {
      // Try to find the driver at the root of the chain
      const args = p.node.arguments;
      const width = args[0] || j.numericLiteral(1280);
      const height = args[1] || j.numericLiteral(720);
      p.node.callee = j.memberExpression(j.identifier('page'), j.identifier('setViewportSize'));
      p.node.arguments = [
        j.objectExpression([
          j.objectProperty(j.identifier('width'), width),
          j.objectProperty(j.identifier('height'), height),
        ]),
      ];
      warnings.push(`navigation: setSize converted to setViewportSize in ${filePath}`);
    });

  // ── 10. driver.manage().window().maximize() → page.setViewportSize({ width: 1920, height: 1080 }) ──
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'maximize' },
      },
    })
    .filter((p) => {
      const obj = p.node.callee.object;
      return obj.type === 'CallExpression' && obj.callee?.property?.name === 'window';
    })
    .forEach((p) => {
      p.node.callee = j.memberExpression(j.identifier('page'), j.identifier('setViewportSize'));
      p.node.arguments = [
        j.objectExpression([
          j.objectProperty(j.identifier('width'), j.numericLiteral(1920)),
          j.objectProperty(j.identifier('height'), j.numericLiteral(1080)),
        ]),
      ];
      warnings.push(`navigation: window.maximize() → setViewportSize(1920,1080) in ${filePath}`);
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '04-navigation', run };
