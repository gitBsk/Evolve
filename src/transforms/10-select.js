/**
 * Transform 10: Select (Dropdown)
 *
 * Converts Selenium Select class operations to Playwright equivalents.
 *
 * Patterns:
 *   new Select(el).selectByVisibleText(text)   → el.selectOption({ label: text })
 *   new Select(el).selectByValue(value)        → el.selectOption(value)
 *   new Select(el).selectByIndex(n)            → el.selectOption({ index: n })
 *   new Select(el).getOptions()                → el.locator('option').all()
 *   new Select(el).getFirstSelectedOption()    → el.locator('option:checked').first()
 *   new Select(el).getAllSelectedOptions()      → el.locator('option:checked').all()
 *   new Select(el).deselectAll()               → el.evaluate(el => { el.selectedIndex = -1 })
 *   new Select(el).isMultiple()                → el.evaluate(el => el.multiple)
 *
 * Strategy:
 *   We detect `const sel = new Select(el)` and track the variable name,
 *   then convert all method calls on that variable.
 *   Also handles inline: new Select(el).selectByVisibleText(text)
 */

const jscodeshift = require('jscodeshift');

const j = jscodeshift.withParser('babylon');

function isNewSelect(node) {
  return (
    node &&
    node.type === 'NewExpression' &&
    node.callee &&
    node.callee.type === 'Identifier' &&
    node.callee.name === 'Select'
  );
}

function convertSelectMethod(selectEl, method, args, filePath, warnings) {
  switch (method) {
    case 'selectByVisibleText':
      return j.callExpression(j.memberExpression(selectEl, j.identifier('selectOption')), [
        j.objectExpression([
          j.objectProperty(j.identifier('label'), args[0] || j.stringLiteral('')),
        ]),
      ]);

    case 'selectByValue':
      return j.callExpression(j.memberExpression(selectEl, j.identifier('selectOption')), [
        args[0] || j.stringLiteral(''),
      ]);

    case 'selectByIndex':
      return j.callExpression(j.memberExpression(selectEl, j.identifier('selectOption')), [
        j.objectExpression([
          j.objectProperty(j.identifier('index'), args[0] || j.numericLiteral(0)),
        ]),
      ]);

    case 'getOptions':
      return j.callExpression(
        j.memberExpression(
          j.callExpression(j.memberExpression(selectEl, j.identifier('locator')), [
            j.stringLiteral('option'),
          ]),
          j.identifier('all')
        ),
        []
      );

    case 'getFirstSelectedOption':
      return j.callExpression(
        j.memberExpression(
          j.callExpression(j.memberExpression(selectEl, j.identifier('locator')), [
            j.stringLiteral('option:checked'),
          ]),
          j.identifier('first')
        ),
        []
      );

    case 'getAllSelectedOptions':
      return j.callExpression(
        j.memberExpression(
          j.callExpression(j.memberExpression(selectEl, j.identifier('locator')), [
            j.stringLiteral('option:checked'),
          ]),
          j.identifier('all')
        ),
        []
      );

    case 'deselectAll': {
      const elParam = j.identifier('el');
      const body = j.assignmentExpression(
        '=',
        j.memberExpression(elParam, j.identifier('selectedIndex')),
        j.unaryExpression('-', j.numericLiteral(1))
      );
      return j.callExpression(j.memberExpression(selectEl, j.identifier('evaluate')), [
        j.arrowFunctionExpression([elParam], body),
      ]);
    }

    case 'isMultiple': {
      const elParam = j.identifier('el');
      return j.callExpression(j.memberExpression(selectEl, j.identifier('evaluate')), [
        j.arrowFunctionExpression([elParam], j.memberExpression(elParam, j.identifier('multiple'))),
      ]);
    }

    default:
      warnings.push(`select: Unhandled Select.${method}() in ${filePath}`);
      return null;
  }
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // Track Select variable names: e.g., const sel = new Select(el)  → { sel: el }
  const selectVarMap = new Map();

  // ── 1. Detect: const sel = new Select(el) ─────────────────────────────
  root
    .find(j.VariableDeclarator)
    .filter((p) => isNewSelect(p.node.init))
    .forEach((p) => {
      if (p.node.id && p.node.id.type === 'Identifier') {
        const varName = p.node.id.name;
        const selectEl = p.node.init.arguments && p.node.init.arguments[0];
        if (selectEl) {
          selectVarMap.set(varName, selectEl);
        }
      }
    });

  // ── 2. Convert method calls on tracked Select variables ───────────────
  selectVarMap.forEach((selectEl, varName) => {
    root
      .find(j.CallExpression, {
        callee: {
          type: 'MemberExpression',
          object: { type: 'Identifier', name: varName },
        },
      })
      .forEach((p) => {
        const method = p.node.callee.property && p.node.callee.property.name;
        const converted = convertSelectMethod(selectEl, method, p.node.arguments, filePath, warnings);
        if (converted) {
          p.replace(converted);
        }
      });

    // Remove the const sel = new Select(el) declaration
    root
      .find(j.VariableDeclaration)
      .filter((p) =>
        p.node.declarations.some(
          (decl) => decl.id?.name === varName && isNewSelect(decl.init)
        )
      )
      .remove();
  });

  // ── 3. Handle inline: new Select(el).selectByVisibleText(text) ────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        object: { type: 'NewExpression' },
      },
    })
    .filter((p) => isNewSelect(p.node.callee.object))
    .forEach((p) => {
      const selectEl = p.node.callee.object.arguments && p.node.callee.object.arguments[0];
      const method = p.node.callee.property && p.node.callee.property.name;
      if (!selectEl || !method) return;

      const converted = convertSelectMethod(selectEl, method, p.node.arguments, filePath, warnings);
      if (converted) {
        p.replace(converted);
      }
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '10-select', run };
