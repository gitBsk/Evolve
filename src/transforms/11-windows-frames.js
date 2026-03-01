/**
 * Transform 11: Windows, Frames & Alerts
 *
 * Converts Selenium window/frame/alert handling to Playwright equivalents.
 *
 * Frame patterns:
 *   driver.switchTo().frame(locator)         → page.frameLocator(sel)  (with warning: need refactor)
 *   driver.switchTo().defaultContent()       → // comment: use parent page
 *   driver.switchTo().parentFrame()          → // parent frame
 *
 * Window patterns:
 *   driver.getWindowHandles()                → context.pages()
 *   driver.getWindowHandle()                 → page   (current page)
 *   driver.switchTo().window(handle)         → context.pages()[n] (manual)
 *   driver.close()                           → page.close()
 *
 * Alert patterns:
 *   driver.switchTo().alert().accept()       → page.on('dialog', d => d.accept())  [with warning]
 *   driver.switchTo().alert().dismiss()      → page.on('dialog', d => d.dismiss())
 *   driver.switchTo().alert().getText()      → dialog.message()
 *   driver.switchTo().alert().sendKeys(t)    → page.on('dialog', d => d.accept(t))
 */

const jscodeshift = require('jscodeshift');
const { isDriverExpression, driverExprToPageExpr } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

/** Check: driver.switchTo().X() chain */
function getSwitchToChain(callNode) {
  // callNode: driver.switchTo().alert().accept()
  if (!callNode || callNode.type !== 'CallExpression') return null;
  const outerMethod = callNode.callee?.property?.name;
  const middle = callNode.callee?.object;
  if (!middle || middle.type !== 'CallExpression') return null;
  const middleMethod = middle.callee?.property?.name;
  const switchToCall = middle.callee?.object;
  if (!switchToCall || switchToCall.type !== 'CallExpression') return null;
  if (switchToCall.callee?.property?.name !== 'switchTo') return null;
  if (!isDriverExpression(switchToCall.callee?.object)) return null;

  return {
    driverExpr: switchToCall.callee.object,
    switchMethod: middleMethod,  // 'alert', 'frame', 'window', 'defaultContent', 'parentFrame'
    switchArgs: middle.arguments || [],
    action: outerMethod,         // 'accept', 'dismiss', 'getText', 'sendKeys'
    actionArgs: callNode.arguments || [],
  };
}

/** Check: driver.switchTo().frame(…) or driver.switchTo().defaultContent() */
function getSwitchToDirectChain(callNode) {
  if (!callNode || callNode.type !== 'CallExpression') return null;
  const method = callNode.callee?.property?.name;
  const obj = callNode.callee?.object;
  if (!obj || obj.type !== 'CallExpression') return null;
  if (obj.callee?.property?.name !== 'switchTo') return null;
  if (!isDriverExpression(obj.callee?.object)) return null;
  return { driverExpr: obj.callee.object, method, args: callNode.arguments || [] };
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. Alert: driver.switchTo().alert().accept/dismiss/getText/sendKeys ─
  root
    .find(j.ExpressionStatement)
    .filter((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      return getSwitchToChain(expr) !== null;
    })
    .forEach((p) => {
      let expr = p.node.expression;
      const isAwaited = expr.type === 'AwaitExpression';
      if (isAwaited) expr = expr.argument;

      const chain = getSwitchToChain(expr);
      if (!chain) return;
      const { driverExpr, switchMethod, switchArgs, action, actionArgs } = chain;

      if (switchMethod === 'alert') {
        warnings.push(
          `windows-frames: alert handling in ${filePath} — ` +
            `Use page.on('dialog', …) BEFORE the action that triggers the dialog`
        );

        // Build: page.on('dialog', async dialog => dialog.accept())
        const dialogParam = j.identifier('dialog');
        let dialogBody;

        switch (action) {
          case 'accept':
            dialogBody = j.callExpression(j.memberExpression(dialogParam, j.identifier('accept')), []);
            break;
          case 'dismiss':
            dialogBody = j.callExpression(j.memberExpression(dialogParam, j.identifier('dismiss')), []);
            break;
          case 'sendKeys':
            dialogBody = j.callExpression(
              j.memberExpression(dialogParam, j.identifier('accept')),
              actionArgs
            );
            break;
          default:
            warnings.push(`windows-frames: Unhandled alert action .${action}() in ${filePath}`);
            return;
        }

        const handler = j.arrowFunctionExpression([dialogParam], dialogBody);
        handler.async = true;

        const onCall = j.callExpression(
          j.memberExpression(j.identifier('page'), j.identifier('on')),
          [j.stringLiteral('dialog'), handler]
        );

        p.node.expression = onCall;
        return;
      }

      if (switchMethod === 'window') {
        warnings.push(
          `windows-frames: switchTo().window() in ${filePath} — ` +
            `use const pages = context.pages(); const newPage = pages[1]; manually`
        );
        p.prune();
        return;
      }

      if (switchMethod === 'frame') {
        warnings.push(
          `windows-frames: switchTo().frame() in ${filePath} — ` +
            `use page.frameLocator(selector) and scope calls to it`
        );
        p.prune();
        return;
      }
    });

  // ── 2. driver.switchTo().defaultContent() / frame(…) as expression stmt ─
  root
    .find(j.ExpressionStatement)
    .filter((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      const chain = getSwitchToDirectChain(expr);
      return chain !== null;
    })
    .forEach((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      const chain = getSwitchToDirectChain(expr);
      if (!chain) return;

      const { method, args } = chain;

      if (method === 'defaultContent' || method === 'parentFrame') {
        warnings.push(
          `windows-frames: switchTo().${method}() removed in ${filePath} — Playwright frame scope is implicit`
        );
        p.prune();
        return;
      }

      if (method === 'frame') {
        const frameArg = args[0];
        let selector;
        if (frameArg && (frameArg.type === 'StringLiteral' || frameArg.type === 'Literal')) {
          selector = frameArg;
        } else if (frameArg && frameArg.type === 'NumericLiteral') {
          // index-based frame — Playwright uses nth()
          const frameLocator = j.callExpression(
            j.memberExpression(j.identifier('page'), j.identifier('frameLocator')),
            [j.stringLiteral('iframe')]
          );
          const nthFrame = j.callExpression(
            j.memberExpression(frameLocator, j.identifier('nth')),
            [frameArg]
          );
          warnings.push(
            `windows-frames: Index-based frame switch in ${filePath} — use page.frameLocator('iframe').nth(n)`
          );
          p.node.expression = j.assignmentExpression(
            '=',
            j.identifier('frameLocator'),
            nthFrame
          );
          return;
        } else {
          selector = j.stringLiteral('iframe');
        }

        const frameLocatorCall = j.callExpression(
          j.memberExpression(j.identifier('page'), j.identifier('frameLocator')),
          [selector]
        );
        warnings.push(
          `windows-frames: switchTo().frame() in ${filePath} — store result and use for locating elements`
        );
        p.node.expression = j.assignmentExpression('=', j.identifier('frameLocator'), frameLocatorCall);
        return;
      }
    });

  // ── 3. driver.getWindowHandles() → context.pages() ───────────────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      return (
        p.node.callee?.type === 'MemberExpression' &&
        p.node.callee.property?.name === 'getWindowHandles' &&
        isDriverExpression(p.node.callee.object)
      );
    })
    .forEach((p) => {
      p.node.callee = j.memberExpression(j.identifier('context'), j.identifier('pages'));
      p.node.arguments = [];
      warnings.push(`windows-frames: getWindowHandles() → context.pages() in ${filePath}`);
    });

  // ── 4. driver.getWindowHandle() → page  (just reference page)  ────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      return (
        p.node.callee?.type === 'MemberExpression' &&
        p.node.callee.property?.name === 'getWindowHandle' &&
        isDriverExpression(p.node.callee.object)
      );
    })
    .forEach((p) => {
      p.replace(j.identifier('page'));
      warnings.push(`windows-frames: getWindowHandle() → page reference in ${filePath}`);
    });

  // ── 5. driver.close() → page.close() ─────────────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      return (
        p.node.callee?.type === 'MemberExpression' &&
        p.node.callee.property?.name === 'close' &&
        isDriverExpression(p.node.callee.object)
      );
    })
    .forEach((p) => {
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('close'));
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '11-windows-frames', run };
