/**
 * Transform 06: Keyboard (Actions API)
 *
 * Converts Selenium Actions API keyboard operations to Playwright keyboard API.
 *
 * Patterns:
 *   new Actions(driver).sendKeys(Key.ENTER).perform()          → page.keyboard.press('Enter')
 *   new Actions(driver).keyDown(Key.SHIFT).sendKeys('a')…      → page.keyboard.down('Shift'); …
 *   new Actions(driver).keyUp(Key.SHIFT).perform()             → page.keyboard.up('Shift')
 *   driver.actions().sendKeys(Key.ENTER).perform()             → page.keyboard.press('Enter')
 */

const jscodeshift = require('jscodeshift');
const { resolveKeyConstant } = require('../utils/keys-map');
const { isDriverExpression } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

/** True if node is: new Actions(driver) or driver.actions() */
function isActionsCreation(node) {
  if (!node) return false;
  // new Actions(driver)
  if (node.type === 'NewExpression' && node.callee.type === 'Identifier' && node.callee.name === 'Actions')
    return true;
  // driver.actions()
  if (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    node.callee.property.name === 'actions' &&
    isDriverExpression(node.callee.object)
  )
    return true;
  return false;
}

/** Walk a chained call like new Actions(driver).x().y().perform() and collect steps */
function extractActionsChain(callNode) {
  const steps = [];
  let node = callNode;

  // Peel off .perform() at the top
  if (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    node.callee.property.name === 'perform'
  ) {
    node = node.callee.object;
  }

  // Walk the chain bottom-up
  while (node && node.type === 'CallExpression') {
    const method = node.callee.type === 'MemberExpression' && node.callee.property.name;
    if (!method) break;
    steps.unshift({ method, args: node.arguments || [] });
    node = node.callee.object;
  }

  if (!isActionsCreation(node)) return null;
  return steps;
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  const MOUSE_STEPS = new Set(['moveToElement', 'click', 'doubleClick', 'contextClick', 'dragAndDrop', 'clickAndHold', 'release']);
  const KEYBOARD_STEPS = new Set(['sendKeys', 'keyDown', 'keyUp']);

  // Find ExpressionStatements containing Actions chains ending in .perform()
  // Only process chains that are keyboard-only (no mouse steps)
  root
    .find(j.ExpressionStatement)
    .filter((p) => {
      let expr = p.node.expression;
      // Handle: await new Actions(…).…perform()
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      if (!expr || expr.type !== 'CallExpression') return false;
      const callee = expr.callee;
      if (!callee || callee.type !== 'MemberExpression') return false;
      if (callee.property.name !== 'perform') return false;
      const steps = extractActionsChain(expr);
      if (!steps) return false;
      // Skip chains that have any mouse steps — those are handled by 07-mouse-actions
      const hasMouse = steps.some((s) => MOUSE_STEPS.has(s.method));
      if (hasMouse) return false;
      // Only process chains with at least one keyboard step
      return steps.some((s) => KEYBOARD_STEPS.has(s.method));
    })
    .forEach((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;

      const steps = extractActionsChain(expr);
      if (!steps) return;

      const stmts = [];
      let bufferedKeys = [];

      const flushKeys = () => {
        if (bufferedKeys.length === 0) return;
        const combined = bufferedKeys.join('+');
        stmts.push(
          j.expressionStatement(
            j.awaitExpression(
              j.callExpression(
                j.memberExpression(
                  j.memberExpression(j.identifier('page'), j.identifier('keyboard')),
                  j.identifier('press')
                ),
                [j.stringLiteral(combined)]
              )
            )
          )
        );
        bufferedKeys = [];
      };

      for (const step of steps) {
        const { method, args } = step;

        if (method === 'sendKeys') {
          flushKeys();
          for (const arg of args) {
            const key = resolveKeyConstant(arg);
            if (key) {
              stmts.push(
                j.expressionStatement(
                  j.awaitExpression(
                    j.callExpression(
                      j.memberExpression(
                        j.memberExpression(j.identifier('page'), j.identifier('keyboard')),
                        j.identifier('press')
                      ),
                      [j.stringLiteral(key)]
                    )
                  )
                )
              );
            } else {
              // Plain text → keyboard.type()
              stmts.push(
                j.expressionStatement(
                  j.awaitExpression(
                    j.callExpression(
                      j.memberExpression(
                        j.memberExpression(j.identifier('page'), j.identifier('keyboard')),
                        j.identifier('type')
                      ),
                      [arg]
                    )
                  )
                )
              );
            }
          }
        } else if (method === 'keyDown') {
          flushKeys();
          const key = args[0] && resolveKeyConstant(args[0]);
          const keyStr = key || (args[0] && (args[0].value || 'Unknown'));
          stmts.push(
            j.expressionStatement(
              j.awaitExpression(
                j.callExpression(
                  j.memberExpression(
                    j.memberExpression(j.identifier('page'), j.identifier('keyboard')),
                    j.identifier('down')
                  ),
                  [j.stringLiteral(keyStr || '')]
                )
              )
            )
          );
        } else if (method === 'keyUp') {
          flushKeys();
          const key = args[0] && resolveKeyConstant(args[0]);
          const keyStr = key || (args[0] && (args[0].value || 'Unknown'));
          stmts.push(
            j.expressionStatement(
              j.awaitExpression(
                j.callExpression(
                  j.memberExpression(
                    j.memberExpression(j.identifier('page'), j.identifier('keyboard')),
                    j.identifier('up')
                  ),
                  [j.stringLiteral(keyStr || '')]
                )
              )
            )
          );
        } else {
          warnings.push(`keyboard: Unhandled Actions step .${method}() in ${filePath}`);
        }
      }

      flushKeys();

      if (stmts.length > 0) {
        p.replace(...stmts);
      } else {
        warnings.push(`keyboard: Could not convert Actions chain in ${filePath}`);
      }
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '06-keyboard', run };
