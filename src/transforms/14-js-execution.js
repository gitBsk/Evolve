/**
 * Transform 14: JavaScript Execution
 *
 * Converts Selenium executeScript / executeAsyncScript to Playwright evaluate().
 *
 * Patterns:
 *   driver.executeScript(script, ...args)       → page.evaluate(script, args)
 *   driver.executeAsyncScript(script, ...args)  → page.evaluate(script, args)  [with warning]
 *
 * Common inline patterns:
 *   driver.executeScript("arguments[0].click()", el)          → el.click() / el.dispatchEvent('click')
 *   driver.executeScript("arguments[0].scrollIntoView()", el) → el.scrollIntoViewIfNeeded()
 *   driver.executeScript("return arguments[0].innerHTML", el) → el.innerHTML()
 *   driver.executeScript("return arguments[0].value", el)     → el.inputValue()
 *   driver.executeScript("window.scrollTo(0,0)")              → page.evaluate(() => window.scrollTo(0,0))
 *   driver.executeScript("return document.title")             → page.title()
 */

const jscodeshift = require('jscodeshift');
const { isDriverExpression, driverExprToPageExpr } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

/** Try to detect common inline execute patterns and return an optimized expression */
function tryOptimizeExecuteScript(scriptArg, extraArgs) {
  if (!scriptArg || scriptArg.type !== 'StringLiteral') return null;
  const script = scriptArg.value.trim();
  const firstEl = extraArgs && extraArgs[0];

  // arguments[0].click() → el.click()
  if (/^arguments\[0\]\.click\(\)/.test(script) && firstEl) {
    return j.callExpression(j.memberExpression(firstEl, j.identifier('click')), []);
  }

  // arguments[0].scrollIntoView() → el.scrollIntoViewIfNeeded()
  if (/^arguments\[0\]\.scrollIntoView/.test(script) && firstEl) {
    return j.callExpression(j.memberExpression(firstEl, j.identifier('scrollIntoViewIfNeeded')), []);
  }

  // arguments[0].focus() → el.focus()
  if (/^arguments\[0\]\.focus\(\)/.test(script) && firstEl) {
    return j.callExpression(j.memberExpression(firstEl, j.identifier('focus')), []);
  }

  // return arguments[0].innerHTML → el.innerHTML()
  if (/^return arguments\[0\]\.innerHTML/.test(script) && firstEl) {
    return j.callExpression(j.memberExpression(firstEl, j.identifier('innerHTML')), []);
  }

  // return arguments[0].value → el.inputValue()
  if (/^return arguments\[0\]\.value/.test(script) && firstEl) {
    return j.callExpression(j.memberExpression(firstEl, j.identifier('inputValue')), []);
  }

  // return arguments[0].innerText → el.innerText()
  if (/^return arguments\[0\]\.innerText/.test(script) && firstEl) {
    return j.callExpression(j.memberExpression(firstEl, j.identifier('innerText')), []);
  }

  // return document.title → page.title()
  if (/^return document\.title/.test(script)) {
    return j.callExpression(j.memberExpression(j.identifier('page'), j.identifier('title')), []);
  }

  // arguments[0].setAttribute(…) or arguments[0].style.X
  // Fallthrough to generic evaluate

  return null;
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── executeScript ─────────────────────────────────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      return (
        p.node.callee?.type === 'MemberExpression' &&
        p.node.callee.property?.name === 'executeScript' &&
        isDriverExpression(p.node.callee.object)
      );
    })
    .forEach((p) => {
      const args = p.node.arguments || [];
      const scriptArg = args[0];
      const extraArgs = args.slice(1);
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);

      // Try common optimizations first
      const optimized = tryOptimizeExecuteScript(scriptArg, extraArgs);
      if (optimized) {
        p.replace(optimized);
        return;
      }

      // Generic: page.evaluate(script, args)
      // If extra args present, pass as second argument array
      const evaluateArgs = [scriptArg];
      if (extraArgs.length === 1) {
        evaluateArgs.push(extraArgs[0]);
      } else if (extraArgs.length > 1) {
        evaluateArgs.push(j.arrayExpression(extraArgs));
        warnings.push(
          `js-execution: Multiple executeScript args wrapped in array in ${filePath}`
        );
      }

      // Wrap script in arrow if it's a raw string starting with "return"
      if (
        scriptArg &&
        scriptArg.type === 'StringLiteral' &&
        scriptArg.value.trim().startsWith('return ')
      ) {
        // Convert "return X" → page.evaluate(() => X)
        const body = scriptArg.value.trim().replace(/^return\s+/, '');
        // Can't safely parse arbitrary JS — keep as string
        warnings.push(
          `js-execution: executeScript("return …") in ${filePath} — verify page.evaluate() call`
        );
      }

      p.node.callee = j.memberExpression(pageExpr, j.identifier('evaluate'));
      p.node.arguments = evaluateArgs;
    });

  // ── executeAsyncScript ────────────────────────────────────────────────
  root
    .find(j.CallExpression)
    .filter((p) => {
      return (
        p.node.callee?.type === 'MemberExpression' &&
        p.node.callee.property?.name === 'executeAsyncScript' &&
        isDriverExpression(p.node.callee.object)
      );
    })
    .forEach((p) => {
      const args = p.node.arguments || [];
      const pageExpr = driverExprToPageExpr(j, p.node.callee.object);
      p.node.callee = j.memberExpression(pageExpr, j.identifier('evaluate'));
      warnings.push(
        `js-execution: executeAsyncScript() → page.evaluate() in ${filePath} — ` +
          `Playwright evaluate() supports async functions natively`
      );
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '14-js-execution', run };
