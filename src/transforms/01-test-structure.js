/**
 * Transform 01: Test Structure
 *
 * Converts Mocha/Jasmine/bare-function test patterns to Playwright's test API.
 *
 * Handled conversions:
 *   describe('…', fn)         → test.describe('…', fn)
 *   context('…', fn)          → test.describe('…', fn)   (Mocha alias)
 *   it('…', fn)               → test('…', fn)  with ({ page }) injection
 *   it.only / xit             → test.only / test.skip
 *   it.skip                   → test.skip
 *   describe.only / fdescribe → test.describe.only
 *   describe.skip / xdescribe → test.describe.skip
 *   before(fn)                → test.beforeAll(fn)
 *   after(fn)                 → test.afterAll(fn)
 *   beforeEach(fn)            → test.beforeEach(fn) with ({ page }) injection
 *   afterEach(fn)             → test.afterEach(fn)  with ({ page }) injection
 *   async function test() {}  → test('migrated: …', async ({ page }) => {})
 *   test()                    removed (bare invocation)
 */

const jscodeshift = require('jscodeshift');
const path = require('path');
const { addPageParam, buildMember, ensureAsync } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

// ─── helpers ───────────────────────────────────────────────────────────────

function isCallTo(node, ...names) {
  if (!node || node.type !== 'CallExpression') return false;
  const { callee } = node;
  // bare call: it(...), describe(...)
  if (callee.type === 'Identifier') return names.includes(callee.name);
  // member call: it.only(...), describe.skip(...)
  if (callee.type === 'MemberExpression' && callee.object.type === 'Identifier')
    return names.includes(callee.object.name);
  return false;
}

function getMemberSuffix(callNode) {
  const { callee } = callNode;
  if (callee.type === 'MemberExpression' && callee.property) return callee.property.name;
  return null;
}

/** Rewrite fn params to inject { page } and ensure async */
function injectPage(fnNode) {
  if (!fnNode) return;
  addPageParam(j, fnNode);
}

/** Convert a Mocha-style function to an arrow function with async + { page } */
function toArrowAsync(fnNode, injectPageParam = true) {
  const body = fnNode.body || j.blockStatement([]);
  const arrow = j.arrowFunctionExpression([], body);
  arrow.async = true;
  if (injectPageParam) injectPage(arrow);
  return arrow;
}

// ─── main ──────────────────────────────────────────────────────────────────

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];
  const baseName = path.basename(filePath);

  // ── 1. describe / context → test.describe ──────────────────────────────
  root
    .find(j.ExpressionStatement, {
      expression: { type: 'CallExpression' },
    })
    .filter((p) => {
      const call = p.node.expression;
      return isCallTo(call, 'describe', 'context', 'fdescribe', 'xdescribe');
    })
    .forEach((p) => {
      const call = p.node.expression;
      const calleeName =
        call.callee.type === 'Identifier' ? call.callee.name : call.callee.object.name;
      const suffix = getMemberSuffix(call);

      let newCallee;
      if (calleeName === 'fdescribe') {
        newCallee = buildMember(j, 'test', 'describe', 'only');
      } else if (calleeName === 'xdescribe') {
        newCallee = buildMember(j, 'test', 'describe', 'skip');
      } else if (suffix === 'only') {
        newCallee = buildMember(j, 'test', 'describe', 'only');
      } else if (suffix === 'skip') {
        newCallee = buildMember(j, 'test', 'describe', 'skip');
      } else {
        newCallee = buildMember(j, 'test', 'describe');
      }

      call.callee = newCallee;

      // Ensure the callback is an arrow function
      const cb = call.arguments && call.arguments[1];
      if (cb && (cb.type === 'FunctionExpression' || cb.type === 'FunctionDeclaration')) {
        const arrow = j.arrowFunctionExpression([], cb.body);
        arrow.async = cb.async || false;
        call.arguments[1] = arrow;
      }
    });

  // ── 2. it / test('name', fn) → test('name', async ({ page }) => {}) ──
  root
    .find(j.ExpressionStatement, {
      expression: { type: 'CallExpression' },
    })
    .filter((p) => {
      const call = p.node.expression;
      return isCallTo(call, 'it', 'fit', 'xit', 'specify');
    })
    .forEach((p) => {
      const call = p.node.expression;
      const calleeName =
        call.callee.type === 'Identifier' ? call.callee.name : call.callee.object.name;
      const suffix = getMemberSuffix(call);

      let newCallee;
      if (calleeName === 'fit') {
        newCallee = buildMember(j, 'test', 'only');
      } else if (calleeName === 'xit') {
        newCallee = buildMember(j, 'test', 'skip');
      } else if (suffix === 'only') {
        newCallee = buildMember(j, 'test', 'only');
      } else if (suffix === 'skip') {
        newCallee = buildMember(j, 'test', 'skip');
      } else {
        newCallee = j.identifier('test');
      }

      call.callee = newCallee;

      // Convert callback to async arrow with { page }
      const cb = call.arguments && call.arguments[call.arguments.length - 1];
      if (cb && (cb.type === 'FunctionExpression' || cb.type === 'ArrowFunctionExpression')) {
        injectPage(cb);
        ensureAsync(cb);
      }
    });

  // ── 3. before → test.beforeAll ────────────────────────────────────────
  root
    .find(j.ExpressionStatement, {
      expression: {
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'before' },
      },
    })
    .forEach((p) => {
      const call = p.node.expression;
      call.callee = buildMember(j, 'test', 'beforeAll');
      const cb = call.arguments && call.arguments[0];
      if (cb && cb.type === 'FunctionExpression') {
        const arrow = j.arrowFunctionExpression([], cb.body);
        arrow.async = true;
        call.arguments[0] = arrow;
      }
    });

  // ── 4. after → test.afterAll ──────────────────────────────────────────
  root
    .find(j.ExpressionStatement, {
      expression: {
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'after' },
      },
    })
    .forEach((p) => {
      const call = p.node.expression;
      call.callee = buildMember(j, 'test', 'afterAll');
      const cb = call.arguments && call.arguments[0];
      if (cb && cb.type === 'FunctionExpression') {
        const arrow = j.arrowFunctionExpression([], cb.body);
        arrow.async = true;
        call.arguments[0] = arrow;
      }
    });

  // ── 5. beforeEach → test.beforeEach (with { page }) ───────────────────
  root
    .find(j.ExpressionStatement, {
      expression: {
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'beforeEach' },
      },
    })
    .forEach((p) => {
      const call = p.node.expression;
      call.callee = buildMember(j, 'test', 'beforeEach');
      const cb = call.arguments && call.arguments[0];
      if (cb && (cb.type === 'FunctionExpression' || cb.type === 'ArrowFunctionExpression')) {
        injectPage(cb);
        ensureAsync(cb);
      }
    });

  // ── 6. afterEach → test.afterEach (with { page }) ─────────────────────
  root
    .find(j.ExpressionStatement, {
      expression: {
        type: 'CallExpression',
        callee: { type: 'Identifier', name: 'afterEach' },
      },
    })
    .forEach((p) => {
      const call = p.node.expression;
      call.callee = buildMember(j, 'test', 'afterEach');
      const cb = call.arguments && call.arguments[0];
      if (cb && (cb.type === 'FunctionExpression' || cb.type === 'ArrowFunctionExpression')) {
        injectPage(cb);
        ensureAsync(cb);
      }
    });

  // ── 7. async function test() {} → test('migrated: …', async ({ page }) => {}) ──
  const fnDecls = root.find(j.FunctionDeclaration, { id: { name: 'test' } });
  if (fnDecls.size() > 0) {
    const fnNode = fnDecls.at(0).get().node;
    const bodyStmts = fnNode.body && fnNode.body.body ? fnNode.body.body : [];

    const pagePattern = j.objectPattern([
      j.objectProperty.from({
        key: j.identifier('page'),
        value: j.identifier('page'),
        shorthand: true,
      }),
    ]);
    const arrow = j.arrowFunctionExpression([pagePattern], j.blockStatement(bodyStmts));
    arrow.async = true;

    const testCallStmt = j.expressionStatement(
      j.callExpression(j.identifier('test'), [
        j.stringLiteral(`migrated: ${baseName}`),
        arrow,
      ])
    );

    fnDecls.at(0).replaceWith(testCallStmt);

    // Remove bare test() invocations with 0 args
    root
      .find(j.ExpressionStatement, {
        expression: {
          type: 'CallExpression',
          callee: { type: 'Identifier', name: 'test' },
        },
      })
      .filter((p) => (p.node.expression.arguments || []).length === 0)
      .remove();
  }

  return { code: root.toSource(), warnings };
}

module.exports = { name: '01-test-structure', run };
