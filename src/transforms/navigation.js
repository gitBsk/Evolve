const jscodeshift = require("jscodeshift");

function run(code) {
  const j = jscodeshift.withParser("babylon");
  const root = j(code);
  const warnings = [];

  // await driver.get(x) -> await page.goto(x)
  root
    .find(j.AwaitExpression, {
      argument: {
        type: "CallExpression",
        callee: {
          type: "MemberExpression",
          object: { type: "Identifier", name: "driver" },
          property: { type: "Identifier", name: "get" },
        },
      },
    })
    .forEach((p) => {
      const call = p.node.argument;
      call.callee.object.name = "page";
      call.callee.property.name = "goto";
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: "navigation", run };
