const jscodeshift = require("jscodeshift");
const path = require("path");

function run(code, { filePath }) {
  const j = jscodeshift.withParser("babylon");
  const root = j(code);
  const warnings = [];

  const testName = `migrated: ${path.basename(filePath)}`;

  // 1) Find: async function test() { ... }
  const fn = root.find(j.FunctionDeclaration, { id: { name: "test" } });

  if (fn.size() === 0) {
    warnings.push(`wrapWithPlaywrightTest: No function named "test" found in ${filePath}`);
    return { code: root.toSource(), warnings };
  }

  // If multiple "test" functions exist, we convert the first and warn
  if (fn.size() > 1) {
    warnings.push(
      `wrapWithPlaywrightTest: Multiple functions named "test" found in ${filePath}. Converting the first one only.`
    );
  }

  const fnNode = fn.at(0).get().node;

  // Ensure it's async (otherwise it still can work, but Playwright test should be async)
  const bodyStmts = fnNode.body?.body || [];
  if (!fnNode.async) {
    warnings.push(`wrapWithPlaywrightTest: function test() is not async in ${filePath}. Wrapping into async test anyway.`);
  }

  // 2) Replace the function declaration with:
  // test("migrated: file.js", async ({ page }) => { ...original body... })
  const argPattern = j.objectPattern([
    j.objectProperty(j.identifier("page"), j.identifier("page"), false, true),
  ]);

  const fnExpr = j.arrowFunctionExpression([argPattern], j.blockStatement(bodyStmts));
  fnExpr.async = true;

  const testCallStmt = j.expressionStatement(
    j.callExpression(j.identifier("test"), [j.stringLiteral(testName), fnExpr])
  );

  fn.at(0).replaceWith(testCallStmt);

  // 3) Remove ONLY: test(); (zero-argument invocation)
  // IMPORTANT: Do NOT remove the new test("name", fn) call.
  root
    .find(j.ExpressionStatement, {
      expression: { type: "CallExpression", callee: { type: "Identifier", name: "test" } },
    })
    .filter((p) => (p.node.expression.arguments || []).length === 0)
    .remove();

  return { code: root.toSource(), warnings };
}

module.exports = { name: "wrapWithPlaywrightTest", run };
