const jscodeshift = require("jscodeshift");

function run(code) {
  const j = jscodeshift.withParser("babylon");
  const root = j(code);
  const warnings = [];

  const alreadyHas = root
    .find(j.CallExpression, {
      callee: { type: "Identifier", name: "require" },
      arguments: [{ type: "StringLiteral", value: "@playwright/test" }],
    })
    .size();

  if (alreadyHas === 0) {
    const importDecl = j.variableDeclaration("const", [
  j.variableDeclarator(
    j.objectPattern([
      j.property.from({
        kind: "init",
        key: j.identifier("test"),
        value: j.identifier("test"),
        shorthand: true,
      }),
      j.property.from({
        kind: "init",
        key: j.identifier("expect"),
        value: j.identifier("expect"),
        shorthand: true,
      }),
    ]),
    j.callExpression(j.identifier("require"), [j.stringLiteral("@playwright/test")])
  ),
]);



    // insert at top
    const body = root.get().node.program.body;
    body.unshift(importDecl);
  }

  return { code: root.toSource(), warnings };
}

module.exports = { name: "addPlaywrightImport", run };
