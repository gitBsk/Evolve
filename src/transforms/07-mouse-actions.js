/**
 * Transform 07: Mouse Actions (Selenium Actions API)
 *
 * Converts Selenium mouse-based Actions API to Playwright equivalents.
 *
 * Patterns:
 *   new Actions(driver).moveToElement(el).perform()             → el.hover()
 *   new Actions(driver).click(el).perform()                     → el.click()
 *   new Actions(driver).doubleClick(el).perform()               → el.dblclick()
 *   new Actions(driver).contextClick(el).perform()              → el.click({ button: 'right' })
 *   new Actions(driver).dragAndDrop(src, tgt).perform()         → src.dragTo(tgt)
 *   new Actions(driver).moveToElement(el).click().perform()     → el.click()
 *   new Actions(driver).clickAndHold(el).perform()              → page.mouse.down() (with warning)
 *   new Actions(driver).release(el).perform()                   → page.mouse.up()
 */

const jscodeshift = require('jscodeshift');
const { isDriverExpression } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

function isActionsCreation(node) {
  if (!node) return false;
  if (node.type === 'NewExpression' && node.callee?.name === 'Actions') return true;
  if (
    node.type === 'CallExpression' &&
    node.callee?.type === 'MemberExpression' &&
    node.callee.property?.name === 'actions' &&
    isDriverExpression(node.callee.object)
  )
    return true;
  return false;
}

function extractMouseChain(callNode) {
  const steps = [];
  let node = callNode;

  if (
    node.type === 'CallExpression' &&
    node.callee?.type === 'MemberExpression' &&
    node.callee.property?.name === 'perform'
  ) {
    node = node.callee.object;
  }

  while (node && node.type === 'CallExpression') {
    const method = node.callee?.type === 'MemberExpression' && node.callee.property?.name;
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

  root
    .find(j.ExpressionStatement)
    .filter((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      if (!expr || expr.type !== 'CallExpression') return false;
      if (expr.callee?.property?.name !== 'perform') return false;
      return extractMouseChain(expr) !== null;
    })
    .forEach((p) => {
      let expr = p.node.expression;
      if (expr.type === 'AwaitExpression') expr = expr.argument;
      const steps = extractMouseChain(expr);
      if (!steps) return;

      // Check if this chain was already handled by keyboard transform (no mouse ops left)
      const mouseOps = ['moveToElement', 'click', 'doubleClick', 'contextClick', 'dragAndDrop', 'clickAndHold', 'release', 'pause'];
      const hasMouse = steps.some((s) => mouseOps.includes(s.method));
      if (!hasMouse) return;

      const stmts = [];
      let lastEl = null;

      for (const step of steps) {
        const { method, args } = step;

        if (method === 'moveToElement') {
          lastEl = args[0];
          stmts.push(
            j.expressionStatement(
              j.awaitExpression(
                j.callExpression(
                  j.memberExpression(args[0] || j.identifier('element'), j.identifier('hover')),
                  []
                )
              )
            )
          );
        } else if (method === 'click') {
          const target = args[0] || lastEl;
          if (target) {
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(j.memberExpression(target, j.identifier('click')), [])
                )
              )
            );
          } else {
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(
                    j.memberExpression(j.identifier('page'), j.identifier('mouse.click')),
                    []
                  )
                )
              )
            );
            warnings.push(`mouse-actions: click() without target in ${filePath}`);
          }
        } else if (method === 'doubleClick') {
          const target = args[0] || lastEl;
          if (target) {
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(j.memberExpression(target, j.identifier('dblclick')), [])
                )
              )
            );
          }
        } else if (method === 'contextClick') {
          const target = args[0] || lastEl;
          if (target) {
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(j.memberExpression(target, j.identifier('click')), [
                    j.objectExpression([
                      j.objectProperty(j.identifier('button'), j.stringLiteral('right')),
                    ]),
                  ])
                )
              )
            );
          }
        } else if (method === 'dragAndDrop') {
          const src = args[0];
          const tgt = args[1];
          if (src && tgt) {
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(j.memberExpression(src, j.identifier('dragTo')), [tgt])
                )
              )
            );
          } else {
            warnings.push(`mouse-actions: dragAndDrop missing args in ${filePath}`);
          }
        } else if (method === 'clickAndHold') {
          const target = args[0] || lastEl;
          warnings.push(
            `mouse-actions: clickAndHold in ${filePath} — use page.mouse.move/down pattern manually`
          );
          if (target) {
            // Best-effort: hover then mouse.down comment
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(j.memberExpression(target, j.identifier('hover')), [])
                )
              )
            );
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(
                    j.memberExpression(
                      j.memberExpression(j.identifier('page'), j.identifier('mouse')),
                      j.identifier('down')
                    ),
                    []
                  )
                )
              )
            );
          }
        } else if (method === 'release') {
          stmts.push(
            j.expressionStatement(
              j.awaitExpression(
                j.callExpression(
                  j.memberExpression(
                    j.memberExpression(j.identifier('page'), j.identifier('mouse')),
                    j.identifier('up')
                  ),
                  []
                )
              )
            )
          );
        } else if (method === 'pause') {
          const ms = args[0] || j.numericLiteral(500);
          stmts.push(
            j.expressionStatement(
              j.awaitExpression(
                j.callExpression(
                  j.memberExpression(j.identifier('page'), j.identifier('waitForTimeout')),
                  [ms]
                )
              )
            )
          );
        } else {
          warnings.push(`mouse-actions: Unhandled Actions step .${method}() in ${filePath}`);
        }
      }

      if (stmts.length > 0) {
        p.replace(...stmts);
      }
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '07-mouse-actions', run };
