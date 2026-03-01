/**
 * Transform 09: Assertions
 *
 * Converts Node.js assert / chai / webdriver-specific assertions to Playwright expect().
 *
 * Patterns (assert module):
 *   assert.equal(await el.textContent(), 'x')    → await expect(el).toHaveText('x')
 *   assert.strictEqual(await page.url(), url)    → await expect(page).toHaveURL(url)
 *   assert.strictEqual(await page.title(), t)    → await expect(page).toHaveTitle(t)
 *   assert.isTrue(await el.isVisible())          → await expect(el).toBeVisible()
 *   assert.isFalse(await el.isVisible())         → await expect(el).toBeHidden()
 *   assert.isTrue(await el.isEnabled())          → await expect(el).toBeEnabled()
 *   assert.isFalse(await el.isEnabled())         → await expect(el).toBeDisabled()
 *   assert.isTrue(await el.isChecked())          → await expect(el).toBeChecked()
 *   assert.ok(await el.isVisible())              → await expect(el).toBeVisible()
 *   assert.include(await el.textContent(), 'x')  → await expect(el).toContainText('x')
 *
 * Chai-style:
 *   expect(await el.textContent()).to.equal('x') → await expect(el).toHaveText('x')
 *   expect(await el.isVisible()).to.be.true       → await expect(el).toBeVisible()
 *
 * Note: These conversions are best-effort. Complex assertion chains will emit warnings.
 */

const jscodeshift = require('jscodeshift');

const j = jscodeshift.withParser('babylon');

/**
 * Try to detect the Playwright element from an await expression.
 * e.g., await el.textContent() → returns el
 */
function getLocatorFromAwait(awaitExpr) {
  if (!awaitExpr || awaitExpr.type !== 'AwaitExpression') return null;
  const arg = awaitExpr.argument;
  if (!arg || arg.type !== 'CallExpression') return null;
  const callee = arg.callee;
  if (!callee || callee.type !== 'MemberExpression') return null;
  const method = callee.property?.name;
  const ELEMENT_METHODS = [
    'textContent', 'innerText', 'getText',
    'isVisible', 'isEnabled', 'isChecked', 'isDisabled',
    'getAttribute', 'inputValue',
  ];
  if (ELEMENT_METHODS.includes(method)) return callee.object;
  return null;
}

/**
 * Build: await expect(target).matcher(…args)
 */
function buildExpect(target, matcher, args = []) {
  const expectCall = j.callExpression(j.identifier('expect'), [target]);
  const matcherCall = j.callExpression(j.memberExpression(expectCall, j.identifier(matcher)), args);
  return j.awaitExpression(matcherCall);
}

/**
 * Map element method → Playwright matcher
 */
const ELEMENT_METHOD_MATCHER = {
  isVisible: { true: 'toBeVisible', false: 'toBeHidden' },
  isEnabled: { true: 'toBeEnabled', false: 'toBeDisabled' },
  isChecked: { true: 'toBeChecked', false: 'not.toBeChecked' },
  isSelected: { true: 'toBeChecked', false: 'not.toBeChecked' },
  isDisplayed: { true: 'toBeVisible', false: 'toBeHidden' },
};

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. assert.equal / assert.strictEqual / assert.deepEqual ──────────
  const ASSERT_EQUAL_METHODS = ['equal', 'strictEqual', 'deepEqual', 'deepStrictEqual', 'equals'];
  ASSERT_EQUAL_METHODS.forEach((assertMethod) => {
    root
      .find(j.ExpressionStatement, {
        expression: {
          type: 'CallExpression',
          callee: {
            type: 'MemberExpression',
            object: { type: 'Identifier', name: 'assert' },
            property: { type: 'Identifier', name: assertMethod },
          },
        },
      })
      .forEach((p) => {
        const args = p.node.expression.arguments || [];
        const actual = args[0];
        const expected = args[1];
        if (!actual || !expected) return;

        // Check if actual is an await of an element method
        const locator = getLocatorFromAwait(actual);
        const innerMethod = actual?.argument?.callee?.property?.name;

        if (locator && (innerMethod === 'textContent' || innerMethod === 'innerText' || innerMethod === 'getText')) {
          p.node.expression = buildExpect(locator, 'toHaveText', [expected]);
        } else if (actual?.argument?.callee?.property?.name === 'url' || actual?.argument?.callee?.property?.name === 'getCurrentUrl') {
          p.node.expression = buildExpect(j.identifier('page'), 'toHaveURL', [expected]);
        } else if (actual?.argument?.callee?.property?.name === 'title' || actual?.argument?.callee?.property?.name === 'getTitle') {
          p.node.expression = buildExpect(j.identifier('page'), 'toHaveTitle', [expected]);
        } else if (actual?.argument?.callee?.property?.name === 'getAttribute') {
          const elExpr = actual?.argument?.callee?.object;
          const attrArg = actual?.argument?.arguments?.[0];
          if (elExpr && attrArg) {
            p.node.expression = buildExpect(elExpr, 'toHaveAttribute', [attrArg, expected]);
          }
        } else if (actual?.argument?.callee?.property?.name === 'inputValue') {
          const elExpr = actual?.argument?.callee?.object;
          if (elExpr) {
            p.node.expression = buildExpect(elExpr, 'toHaveValue', [expected]);
          }
        } else {
          warnings.push(`assertions: assert.${assertMethod}() could not be auto-converted in ${filePath}`);
        }
      });
  });

  // ── 2. assert.isTrue / assert.ok ─────────────────────────────────────
  ['isTrue', 'ok'].forEach((method) => {
    root
      .find(j.ExpressionStatement, {
        expression: {
          type: 'CallExpression',
          callee: {
            type: 'MemberExpression',
            object: { type: 'Identifier', name: 'assert' },
            property: { type: 'Identifier', name: method },
          },
        },
      })
      .forEach((p) => {
        const actual = p.node.expression.arguments?.[0];
        const locator = getLocatorFromAwait(actual);
        const innerMethod = actual?.argument?.callee?.property?.name;
        if (!locator || !innerMethod) return;

        const mapping = ELEMENT_METHOD_MATCHER[innerMethod];
        if (mapping) {
          p.node.expression = buildExpect(locator, mapping.true);
        } else {
          warnings.push(`assertions: assert.${method}(${innerMethod}) not converted in ${filePath}`);
        }
      });
  });

  // ── 3. assert.isFalse ─────────────────────────────────────────────────
  root
    .find(j.ExpressionStatement, {
      expression: {
        type: 'CallExpression',
        callee: {
          type: 'MemberExpression',
          object: { type: 'Identifier', name: 'assert' },
          property: { type: 'Identifier', name: 'isFalse' },
        },
      },
    })
    .forEach((p) => {
      const actual = p.node.expression.arguments?.[0];
      const locator = getLocatorFromAwait(actual);
      const innerMethod = actual?.argument?.callee?.property?.name;
      if (!locator || !innerMethod) return;

      const mapping = ELEMENT_METHOD_MATCHER[innerMethod];
      if (mapping) {
        p.node.expression = buildExpect(locator, mapping.false);
      } else {
        warnings.push(`assertions: assert.isFalse(${innerMethod}) not converted in ${filePath}`);
      }
    });

  // ── 4. assert.include / assert.contains ───────────────────────────────
  ['include', 'includes', 'contains'].forEach((method) => {
    root
      .find(j.ExpressionStatement, {
        expression: {
          type: 'CallExpression',
          callee: {
            type: 'MemberExpression',
            object: { type: 'Identifier', name: 'assert' },
            property: { type: 'Identifier', name: method },
          },
        },
      })
      .forEach((p) => {
        const args = p.node.expression.arguments || [];
        const actual = args[0];
        const expected = args[1];
        const locator = getLocatorFromAwait(actual);
        const innerMethod = actual?.argument?.callee?.property?.name;
        if (locator && (innerMethod === 'textContent' || innerMethod === 'innerText')) {
          p.node.expression = buildExpect(locator, 'toContainText', [expected]);
        } else {
          warnings.push(`assertions: assert.${method}() not converted in ${filePath}`);
        }
      });
  });

  // ── 5. assert.notEqual / assert.notStrictEqual ────────────────────────
  ['notEqual', 'notStrictEqual'].forEach((method) => {
    root
      .find(j.ExpressionStatement, {
        expression: {
          type: 'CallExpression',
          callee: {
            type: 'MemberExpression',
            object: { type: 'Identifier', name: 'assert' },
            property: { type: 'Identifier', name: method },
          },
        },
      })
      .forEach((p) => {
        warnings.push(`assertions: assert.${method}() — use expect(…).not.toEqual(…) in ${filePath}`);
      });
  });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '09-assertions', run };
