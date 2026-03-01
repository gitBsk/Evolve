const jscodeshift = require("jscodeshift");

function isByCssCall(node) {
  return (
    node &&
    node.type === "CallExpression" &&
    node.callee?.type === "MemberExpression" &&
    node.callee.object?.type === "Identifier" &&
    node.callee.object.name === "By" &&
    node.callee.property?.type === "Identifier" &&
    ["css", "id", "xpath"].includes(node.callee.property.name)
  );
}

function selectorFromByCall(byCall) {
  const method = byCall.callee.property.name;
  const arg = byCall.arguments?.[0];
  if (!arg) return null;

  if (method === "id" && arg.type === "StringLiteral") return { type: "StringLiteral", value: `#${arg.value}` };
  if (method === "css") return arg;
  if (method === "xpath" && arg.type === "StringLiteral") return { type: "StringLiteral", value: `xpath=${arg.value}` };

  return arg;
}

function run(code, { filePath }) {
  const j = jscodeshift.withParser("babylon");
  const root = j(code);
  const warnings = [];

  // driver.findElement(By.css("...")) -> page.locator("...")
  root
    .find(j.CallExpression, {
      callee: {
        type: "MemberExpression",
        object: { type: "Identifier", name: "driver" },
        property: { type: "Identifier", name: "findElement" },
      },
    })
    .forEach((p) => {
      const arg0 = p.node.arguments?.[0];
      if (!isByCssCall(arg0)) {
        warnings.push(`locators: Unhandled findElement argument in ${filePath}`);
        return;
      }

      const selNode = selectorFromByCall(arg0);
      if (!selNode) return;

      p.node.callee.object.name = "page";
      p.node.callee.property.name = "locator";
      p.node.arguments = [selNode];
    });

  // const el = await page.locator("x") -> const el = page.locator("x")
  root
    .find(j.VariableDeclarator, {
      init: {
        type: "AwaitExpression",
        argument: {
          type: "CallExpression",
          callee: {
            type: "MemberExpression",
            object: { type: "Identifier", name: "page" },
            property: { type: "Identifier", name: "locator" },
          },
        },
      },
    })
    .forEach((p) => {
      p.node.init = p.node.init.argument;
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: "locators", run };
