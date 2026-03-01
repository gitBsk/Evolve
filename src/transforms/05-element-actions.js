/**
 * Transform 05: Element Actions
 *
 * Converts Selenium element interaction methods to Playwright equivalents.
 *
 * Patterns:
 *   el.sendKeys("text")             → el.fill("text")
 *   el.sendKeys(Key.ENTER)          → el.press('Enter')
 *   el.sendKeys(Key.chord(…))       → el.press('Control+a')
 *   el.sendKeys("text", Key.ENTER)  → await el.fill("text"); await el.press('Enter');
 *   el.click()                      → el.click()        (no change, same API)
 *   el.clear()                      → el.clear()        (no change)
 *   el.submit()                     → el.press('Enter')
 *   el.getText()                    → el.textContent()
 *   el.getAttribute(attr)           → el.getAttribute(attr)  (same)
 *   el.isDisplayed()                → el.isVisible()
 *   el.isEnabled()                  → el.isEnabled()    (same)
 *   el.isSelected()                 → el.isChecked()
 *   el.getTagName()                 → el.evaluate(el => el.tagName.toLowerCase())
 *   el.getCssValue(prop)            → el.evaluate((el,p) => getComputedStyle(el).getPropertyValue(p), prop)
 *   el.getRect() / getLocation() / getSize() → el.boundingBox()
 *   el.takeScreenshot()             → el.screenshot()
 *   el.scrollIntoView() / scrollIntoViewIfNeeded() → el.scrollIntoViewIfNeeded()
 */

const jscodeshift = require('jscodeshift');
const { resolveKeyConstant } = require('../utils/keys-map');

const j = jscodeshift.withParser('babylon');

/** True if node is a Key.CONSTANT or Keys.CONSTANT */
function isKeyConstant(node) {
  return resolveKeyConstant(node) !== null;
}

/** True if node is Key.chord(…) */
function isKeyChord(node) {
  return (
    node &&
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    (node.callee.object.name === 'Key' || node.callee.object.name === 'Keys') &&
    node.callee.property.name === 'chord'
  );
}

/** Convert Key.chord(Key.CTRL, 'a') → 'Control+a' */
function resolveChord(node) {
  if (!isKeyChord(node)) return null;
  const parts = node.arguments.map((arg) => {
    const k = resolveKeyConstant(arg);
    if (k) return k;
    if (arg.type === 'StringLiteral' || arg.type === 'Literal') return arg.value;
    return null;
  });
  if (parts.some((p) => p === null)) return null;
  return parts.join('+');
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. el.sendKeys(…) ─────────────────────────────────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'sendKeys' },
      },
    })
    .forEach((p) => {
      const args = p.node.arguments || [];
      const elExpr = p.node.callee.object;

      // Case 1: single Key constant → press()
      if (args.length === 1 && isKeyConstant(args[0])) {
        const key = resolveKeyConstant(args[0]);
        p.node.callee.property.name = 'press';
        p.node.arguments = [j.stringLiteral(key)];
        return;
      }

      // Case 2: single Key.chord → press('Ctrl+a')
      if (args.length === 1 && isKeyChord(args[0])) {
        const chord = resolveChord(args[0]);
        if (chord) {
          p.node.callee.property.name = 'press';
          p.node.arguments = [j.stringLiteral(chord)];
          return;
        }
      }

      // Case 3: single plain string/template → fill()
      if (
        args.length === 1 &&
        !isKeyConstant(args[0]) &&
        !isKeyChord(args[0])
      ) {
        p.node.callee.property.name = 'fill';
        return;
      }

      // Case 4: mixed args (text + Key.ENTER) → fill() + press() as ExpressionStatements
      // We replace the whole ExpressionStatement above us if possible
      if (args.length > 1) {
        const stmts = [];
        for (const arg of args) {
          if (isKeyConstant(arg)) {
            const key = resolveKeyConstant(arg);
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(
                    j.memberExpression(elExpr, j.identifier('press')),
                    [j.stringLiteral(key)]
                  )
                )
              )
            );
          } else if (isKeyChord(arg)) {
            const chord = resolveChord(arg);
            if (chord) {
              stmts.push(
                j.expressionStatement(
                  j.awaitExpression(
                    j.callExpression(
                      j.memberExpression(elExpr, j.identifier('press')),
                      [j.stringLiteral(chord)]
                    )
                  )
                )
              );
            }
          } else {
            stmts.push(
              j.expressionStatement(
                j.awaitExpression(
                  j.callExpression(
                    j.memberExpression(elExpr, j.identifier('fill')),
                    [arg]
                  )
                )
              )
            );
          }
        }

        // Replace parent ExpressionStatement if we're inside one
        const parent = p.parentPath;
        if (parent && parent.node.type === 'ExpressionStatement') {
          parent.replace(...stmts);
        } else if (parent && parent.node.type === 'AwaitExpression') {
          const grandparent = parent.parentPath;
          if (grandparent && grandparent.node.type === 'ExpressionStatement') {
            grandparent.replace(...stmts);
            return;
          }
        }
        warnings.push(`element-actions: Mixed sendKeys args in ${filePath} — verify output`);
      }
    });

  // ── 2. el.submit() → el.press('Enter') ───────────────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'submit' },
      },
    })
    .forEach((p) => {
      p.node.callee.property.name = 'press';
      p.node.arguments = [j.stringLiteral('Enter')];
    });

  // ── 3. el.getText() → el.textContent() ───────────────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'getText' },
      },
    })
    .forEach((p) => {
      p.node.callee.property.name = 'textContent';
    });

  // ── 4. el.isDisplayed() → el.isVisible() ─────────────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'isDisplayed' },
      },
    })
    .forEach((p) => {
      p.node.callee.property.name = 'isVisible';
    });

  // ── 5. el.isSelected() → el.isChecked() ──────────────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'isSelected' },
      },
    })
    .forEach((p) => {
      p.node.callee.property.name = 'isChecked';
    });

  // ── 6. el.getTagName() → el.evaluate(el => el.tagName.toLowerCase()) ──
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'getTagName' },
      },
    })
    .forEach((p) => {
      const elParam = j.identifier('el');
      const body = j.callExpression(
        j.memberExpression(
          j.memberExpression(elParam, j.identifier('tagName')),
          j.identifier('toLowerCase')
        ),
        []
      );
      const evaluateFn = j.arrowFunctionExpression([elParam], body);
      p.node.callee.property.name = 'evaluate';
      p.node.arguments = [evaluateFn];
    });

  // ── 7. el.getCssValue(prop) → el.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop) ──
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'getCssValue' },
      },
    })
    .forEach((p) => {
      const propArg = p.node.arguments[0];
      const elParam = j.identifier('el');
      const propParam = j.identifier('p');
      const body = j.callExpression(
        j.memberExpression(
          j.callExpression(j.identifier('getComputedStyle'), [elParam]),
          j.identifier('getPropertyValue')
        ),
        [propParam]
      );
      const evaluateFn = j.arrowFunctionExpression([elParam, propParam], body);
      p.node.callee.property.name = 'evaluate';
      p.node.arguments = [evaluateFn, propArg || j.stringLiteral('')];
      warnings.push(`element-actions: getCssValue converted to evaluate() in ${filePath}`);
    });

  // ── 8. el.getRect() / getLocation() / getSize() → el.boundingBox() ───
  ['getRect', 'getLocation', 'getSize'].forEach((method) => {
    root
      .find(j.CallExpression, {
        callee: {
          type: 'MemberExpression',
          property: { type: 'Identifier', name: method },
        },
      })
      .forEach((p) => {
        p.node.callee.property.name = 'boundingBox';
        p.node.arguments = [];
      });
  });

  // ── 9. el.scrollIntoView() → el.scrollIntoViewIfNeeded() ─────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        property: { type: 'Identifier', name: 'scrollIntoView' },
      },
    })
    .forEach((p) => {
      p.node.callee.property.name = 'scrollIntoViewIfNeeded';
      p.node.arguments = [];
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '05-element-actions', run };
