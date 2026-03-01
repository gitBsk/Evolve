/**
 * Transform 03: Locators
 *
 * Converts Selenium locator patterns to Playwright locators.
 *
 * Patterns:
 *   driver.findElement(By.css(sel))        → page.locator(sel)
 *   driver.findElement(By.id(id))          → page.locator('#id')
 *   driver.findElement(By.xpath(xp))       → page.locator('xpath=…')
 *   driver.findElement(By.name(n))         → page.locator('[name="n"]')
 *   driver.findElement(By.className(cls))  → page.locator('.cls')
 *   driver.findElement(By.tagName(tag))    → page.locator('tag')
 *   driver.findElement(By.linkText(t))     → page.getByText(t, { exact: true })
 *   driver.findElement(By.partialLinkText) → page.getByText(t)
 *   driver.findElements(By.*)             → page.locator(…)  (returns Locator, use .all() for array)
 *   this.driver.findElement(…)             → this.page.locator(…)
 *   this.page.findElement(…)              → this.page.locator(…)  (after POM transform)
 *
 *   // Removes stray await from: const el = await page.locator(...)
 */

const jscodeshift = require('jscodeshift');
const {
  isByCall,
  byCallToSelector,
  buildLocatorCall,
  isDriverExpression,
  driverExprToPageExpr,
} = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. *.findElement(By.*) and *.findElements(By.*) ──────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier' },
      },
    })
    .filter((p) => {
      const methodName = p.node.callee.property.name;
      return methodName === 'findElement' || methodName === 'findElements';
    })
    .filter((p) => {
      const arg0 = p.node.arguments && p.node.arguments[0];
      return isByCall(arg0);
    })
    .forEach((p) => {
      const methodName = p.node.callee.property.name;
      const objectExpr = p.node.callee.object;
      const arg0 = p.node.arguments[0];

      // Determine page expression (driver → page, this.driver → this.page)
      let pageExpr;
      if (isDriverExpression(objectExpr)) {
        pageExpr = driverExprToPageExpr(j, objectExpr);
      } else {
        // Could be this.page.findElement (after POM transform) or an unknown obj
        pageExpr = objectExpr;
      }

      const selector = byCallToSelector(j, arg0);
      const locatorCall = buildLocatorCall(j, pageExpr, selector);

      if (methodName === 'findElements') {
        // Wrap in .all() for findElements
        const allCall = j.callExpression(
          j.memberExpression(locatorCall, j.identifier('all')),
          []
        );
        p.replace(allCall);
        warnings.push(
          `locators: findElements converted to .locator().all() in ${filePath} — ` +
            `verify async iteration pattern`
        );
      } else {
        p.replace(locatorCall);
      }
    });

  // ── 2. Remove stray await from `const el = await page.locator(…)` ──
  //       Playwright locators are synchronous; no await needed.
  root
    .find(j.VariableDeclarator)
    .filter((p) => {
      const init = p.node.init;
      if (!init || init.type !== 'AwaitExpression') return false;
      const arg = init.argument;
      if (!arg || arg.type !== 'CallExpression') return false;
      const callee = arg.callee;
      if (!callee || callee.type !== 'MemberExpression') return false;
      const method = callee.property && callee.property.name;
      return ['locator', 'getByText', 'getByRole', 'getByLabel', 'getByPlaceholder',
               'getByTestId', 'getByAltText', 'getByTitle'].includes(method);
    })
    .forEach((p) => {
      p.node.init = p.node.init.argument;
    });

  // ── 3. Also handle *.findElement(nonByArg) — stored locator references ──
  //       e.g., this.driver.findElement(this.usernameLocator) → this.page.locator(this.usernameLocator)
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier' },
      },
    })
    .filter((p) => {
      const method = p.node.callee.property.name;
      return method === 'findElement' || method === 'findElements';
    })
    .filter((p) => {
      // Only handle if argument is NOT a By.* call (that was already handled above)
      // and argument exists (is a stored locator ref like this.usernameLocator)
      const arg0 = p.node.arguments && p.node.arguments[0];
      return arg0 && !isByCall(arg0);
    })
    .forEach((p) => {
      const methodName = p.node.callee.property.name;
      const objectExpr = p.node.callee.object;
      let pageExpr;
      if (isDriverExpression(objectExpr)) {
        pageExpr = driverExprToPageExpr(j, objectExpr);
      } else {
        pageExpr = objectExpr;
      }
      const arg0 = p.node.arguments[0];
      const locatorCall = j.callExpression(
        j.memberExpression(pageExpr, j.identifier('locator')),
        [arg0]
      );
      if (methodName === 'findElements') {
        p.replace(j.callExpression(j.memberExpression(locatorCall, j.identifier('all')), []));
      } else {
        p.replace(locatorCall);
      }
    });

  // ── 4. Convert standalone By.* calls in assignments → selector strings ──
  //       e.g., this.loginBtnLocator = By.css('.btn') → this.loginBtnLocator = '.btn'
  root
    .find(j.CallExpression)
    .filter((p) => isByCall(p.node))
    .forEach((p) => {
      const selector = byCallToSelector(j, p.node);
      // Only convert if selector is a simple string/template (not linkText/role special case)
      if (selector && !selector._byLinkText && !selector._byRole && !selector._byPlaceholder && !selector._byLabel) {
        p.replace(selector);
      }
      // For special cases (linkText, etc.), leave as-is and warn
    });

  // ── 5. Warn on any remaining By.* references ──────────────────────────
  root
    .find(j.MemberExpression, {
      object: { type: 'Identifier', name: 'By' },
    })
    .forEach((p) => {
      warnings.push(
        `locators: Unhandled By.${p.node.property.name}() in ${filePath} — manual review needed`
      );
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '03-locators', run };
