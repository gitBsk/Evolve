/**
 * Transform 08: Waits
 *
 * Converts Selenium wait patterns to Playwright equivalents.
 * Note: Playwright has built-in auto-waiting — most explicit waits can be removed.
 *
 * Patterns:
 *   driver.wait(until.elementLocated(By.*), ms)      → page.waitForSelector(sel, { timeout: ms })
 *   driver.wait(until.elementIsVisible(el), ms)      → page.locator(sel).waitFor({ state: 'visible' })
 *   driver.wait(until.elementIsNotVisible(el), ms)   → locator.waitFor({ state: 'hidden' })
 *   driver.wait(until.elementIsEnabled(el), ms)      → locator.waitFor({ state: 'visible' })
 *   driver.wait(until.elementIsDisabled(el), ms)     → locator.waitFor({ state: 'hidden' })
 *   driver.wait(until.urlContains(str), ms)          → page.waitForURL(`**${str}**`)
 *   driver.wait(until.urlIs(url), ms)                → page.waitForURL(url)
 *   driver.wait(until.urlMatches(regex), ms)         → page.waitForURL(regex)
 *   driver.wait(until.titleIs(title), ms)            → expect(page).toHaveTitle(title)
 *   driver.wait(until.titleContains(title), ms)      → page.waitForFunction(…)
 *   driver.wait(until.alertIsPresent(), ms)          → page.waitForEvent('dialog')
 *   driver.sleep(ms)                                 → page.waitForTimeout(ms)
 *   driver.manage().setTimeouts({ implicit: ms })    → // comment: Playwright auto-waits
 */

const jscodeshift = require('jscodeshift');
const { isDriverExpression, isByCall, byCallToSelector, driverExprToPageExpr } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

function isUntilCall(node, method) {
  if (!node || node.type !== 'CallExpression') return false;
  const { callee } = node;
  if (!callee || callee.type !== 'MemberExpression') return false;
  if (callee.object?.name !== 'until' && callee.object?.name !== 'Until') return false;
  if (method) return callee.property?.name === method;
  return true;
}

function getUntilMethod(node) {
  if (!isUntilCall(node)) return null;
  return node.callee.property.name;
}

/** Build timeout option object */
function timeoutOpt(j, ms) {
  if (!ms) return null;
  return j.objectExpression([
    j.objectProperty(j.identifier('timeout'), ms),
  ]);
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── driver.wait(until.*, ms) patterns ────────────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      const node = p.node;
      // driver.wait(…) or this.driver.wait(…)
      return (
        node.callee?.type === 'MemberExpression' &&
        node.callee.property?.name === 'wait' &&
        isDriverExpression(node.callee.object) &&
        node.arguments?.length >= 1 &&
        isUntilCall(node.arguments[0])
      );
    })
    .forEach((p) => {
      const untilCall = p.node.arguments[0];
      const timeoutMs = p.node.arguments[1] || null;
      const method = getUntilMethod(untilCall);
      const untilArgs = untilCall.arguments || [];
      const driverExpr = p.node.callee.object;
      const pageExpr = driverExprToPageExpr(j, driverExpr);

      const toOpts = (extra = []) => {
        const props = extra;
        if (timeoutMs) props.push(j.objectProperty(j.identifier('timeout'), timeoutMs));
        return props.length ? j.objectExpression(props) : null;
      };

      switch (method) {
        // ── elementLocated(By.*) or elementLocated(selector) → waitForSelector ──
        case 'elementLocated': {
          const byArg = untilArgs[0];
          let selector;
          if (isByCall(byArg)) {
            selector = byCallToSelector(j, byArg);
          } else if (byArg && (byArg.type === 'StringLiteral' || byArg.type === 'Literal' || byArg.type === 'TemplateLiteral')) {
            // Already converted to selector string by 03-locators transform
            selector = byArg;
          } else if (byArg) {
            // Some other expression — use as-is
            selector = byArg;
          }
          if (selector) {
            const opts = toOpts();
            const args = [selector];
            if (opts) args.push(opts);
            p.replace(
              j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForSelector')), args)
            );
          } else {
            warnings.push(`waits: elementLocated non-By arg in ${filePath}`);
          }
          break;
        }

        // ── elementsLocated(By.*) → waitForSelector ──
        case 'elementsLocated': {
          const byArg = untilArgs[0];
          let selector;
          if (isByCall(byArg)) {
            selector = byCallToSelector(j, byArg);
          } else if (byArg) {
            selector = byArg;
          }
          if (selector) {
            const args = [selector];
            if (timeoutMs) args.push(timeoutOpt(j, timeoutMs));
            p.replace(
              j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForSelector')), args)
            );
          }
          break;
        }

        // ── elementIsVisible → locator.waitFor({ state: 'visible' }) ──
        case 'elementIsVisible':
        case 'visibilityOf': {
          const elArg = untilArgs[0];
          const state = j.objectProperty(j.identifier('state'), j.stringLiteral('visible'));
          const opts = timeoutMs
            ? j.objectExpression([state, j.objectProperty(j.identifier('timeout'), timeoutMs)])
            : j.objectExpression([state]);
          if (elArg) {
            p.replace(
              j.callExpression(j.memberExpression(elArg, j.identifier('waitFor')), [opts])
            );
          }
          break;
        }

        // ── elementIsNotVisible → locator.waitFor({ state: 'hidden' }) ──
        case 'elementIsNotVisible':
        case 'invisibilityOf': {
          const elArg = untilArgs[0];
          const state = j.objectProperty(j.identifier('state'), j.stringLiteral('hidden'));
          const opts = timeoutMs
            ? j.objectExpression([state, j.objectProperty(j.identifier('timeout'), timeoutMs)])
            : j.objectExpression([state]);
          if (elArg) {
            p.replace(
              j.callExpression(j.memberExpression(elArg, j.identifier('waitFor')), [opts])
            );
          }
          break;
        }

        // ── elementIsEnabled → locator.waitFor({ state: 'visible' }) ──
        case 'elementToBeClickable':
        case 'elementIsEnabled': {
          const elArg = untilArgs[0];
          if (elArg) {
            const state = j.objectProperty(j.identifier('state'), j.stringLiteral('visible'));
            const opts = timeoutMs
              ? j.objectExpression([state, j.objectProperty(j.identifier('timeout'), timeoutMs)])
              : j.objectExpression([state]);
            p.replace(
              j.callExpression(j.memberExpression(elArg, j.identifier('waitFor')), [opts])
            );
          }
          break;
        }

        // ── elementIsDisabled → locator.waitFor({ state: 'hidden' }) ──
        case 'elementIsDisabled': {
          const elArg = untilArgs[0];
          if (elArg) {
            const state = j.objectProperty(j.identifier('state'), j.stringLiteral('hidden'));
            const opts = timeoutMs
              ? j.objectExpression([state, j.objectProperty(j.identifier('timeout'), timeoutMs)])
              : j.objectExpression([state]);
            p.replace(
              j.callExpression(j.memberExpression(elArg, j.identifier('waitFor')), [opts])
            );
          }
          break;
        }

        // ── elementIsSelected → locator.waitFor({ state: 'visible' }) (best effort) ──
        case 'elementIsSelected': {
          warnings.push(`waits: elementIsSelected → use expect(el).toBeChecked() in ${filePath}`);
          break;
        }

        // ── urlContains → page.waitForURL ──
        case 'urlContains': {
          const urlPart = untilArgs[0];
          let pattern;
          if (urlPart && (urlPart.type === 'StringLiteral' || urlPart.type === 'Literal')) {
            pattern = j.stringLiteral(`**${urlPart.value}**`);
          } else {
            pattern = urlPart;
          }
          const args = [pattern];
          if (timeoutMs) args.push(timeoutOpt(j, timeoutMs));
          p.replace(j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForURL')), args));
          break;
        }

        // ── urlIs → page.waitForURL ──
        case 'urlIs': {
          const args = [untilArgs[0]];
          if (timeoutMs) args.push(timeoutOpt(j, timeoutMs));
          p.replace(j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForURL')), args));
          break;
        }

        // ── urlMatches → page.waitForURL(regex) ──
        case 'urlMatches': {
          const args = [untilArgs[0]];
          if (timeoutMs) args.push(timeoutOpt(j, timeoutMs));
          p.replace(j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForURL')), args));
          break;
        }

        // ── titleIs → expect(page).toHaveTitle / page.waitForFunction ──
        case 'titleIs': {
          const titleArg = untilArgs[0];
          if (titleArg) {
            const args = [titleArg];
            if (timeoutMs) args.push(timeoutOpt(j, timeoutMs));
            p.replace(
              j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForFunction')), [
                j.arrowFunctionExpression(
                  [j.identifier('t')],
                  j.binaryExpression('===', j.memberExpression(j.identifier('document'), j.identifier('title')), j.identifier('t'))
                ),
                titleArg,
                ...(timeoutMs ? [timeoutOpt(j, timeoutMs)] : []),
              ])
            );
          }
          break;
        }

        // ── titleContains → page.waitForFunction ──
        case 'titleContains': {
          const titleArg = untilArgs[0];
          if (titleArg) {
            p.replace(
              j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForFunction')), [
                j.arrowFunctionExpression(
                  [j.identifier('t')],
                  j.callExpression(
                    j.memberExpression(j.memberExpression(j.identifier('document'), j.identifier('title')), j.identifier('includes')),
                    [j.identifier('t')]
                  )
                ),
                titleArg,
                ...(timeoutMs ? [timeoutOpt(j, timeoutMs)] : []),
              ])
            );
          }
          break;
        }

        // ── alertIsPresent → page.waitForEvent('dialog') ──
        case 'alertIsPresent': {
          p.replace(
            j.callExpression(j.memberExpression(pageExpr, j.identifier('waitForEvent')), [
              j.stringLiteral('dialog'),
            ])
          );
          break;
        }

        // ── stalenessOf / elementToBeSelected ──
        case 'stalenessOf': {
          const elArg = untilArgs[0];
          warnings.push(
            `waits: stalenessOf() → use locator.waitFor({ state: 'detached' }) in ${filePath}`
          );
          if (elArg) {
            p.replace(
              j.callExpression(j.memberExpression(elArg, j.identifier('waitFor')), [
                j.objectExpression([
                  j.objectProperty(j.identifier('state'), j.stringLiteral('detached')),
                  ...(timeoutMs ? [j.objectProperty(j.identifier('timeout'), timeoutMs)] : []),
                ]),
              ])
            );
          }
          break;
        }

        default:
          warnings.push(`waits: Unhandled until.${method}() in ${filePath} — manual review needed`);
          break;
      }
    });

  // ── driver.sleep(ms) → page.waitForTimeout(ms) ───────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      return (
        p.node.callee?.type === 'MemberExpression' &&
        p.node.callee.property?.name === 'sleep' &&
        isDriverExpression(p.node.callee.object)
      );
    })
    .forEach((p) => {
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('waitForTimeout'));
    });

  // ── driver.manage().setTimeouts → remove with warning ────────────────
  const setTimeoutsStmts = root
    .find(j.ExpressionStatement)
    .filter((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      return (
        expr?.type === 'CallExpression' &&
        expr.callee?.type === 'MemberExpression' &&
        expr.callee.property?.name === 'setTimeouts' &&
        expr.callee.object?.type === 'CallExpression' &&
        expr.callee.object.callee?.property?.name === 'manage'
      );
    });
  if (setTimeoutsStmts.size() > 0) {
    warnings.push(
      `waits: driver.manage().setTimeouts() removed in ${filePath} — Playwright has built-in auto-waiting`
    );
    setTimeoutsStmts.remove();
  }

  return { code: root.toSource(), warnings };
}

module.exports = { name: '08-waits', run };
