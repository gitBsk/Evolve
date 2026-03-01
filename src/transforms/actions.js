const jscodeshift = require("jscodeshift");

function run(code, { filePath }) {
  const j = jscodeshift.withParser("babylon");
  const root = j(code);
  const warnings = [];

  // el.sendKeys(x) -> el.fill(x)
  root
    .find(j.CallExpression, {
      callee: { type: "MemberExpression", property: { type: "Identifier", name: "sendKeys" } },
    })
    .forEach((p) => {
      p.node.callee.property.name = "fill";
    });

  // driver.quit() -> warning (Playwright runner handles lifecycle)
  root
    .find(j.CallExpression, {
      callee: {
        type: "MemberExpression",
        object: { type: "Identifier", name: "driver" },
        property: { type: "Identifier", name: "quit" },
      },
    })
    .forEach(() => {
      warnings.push(`actions: driver.quit() found in ${filePath} - handle lifecycle in Playwright test runner`);
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: "actions", run };
