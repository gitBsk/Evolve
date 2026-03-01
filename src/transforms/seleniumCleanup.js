const jscodeshift = require("jscodeshift");

function run(code, { filePath }) {
  const j = jscodeshift.withParser("babylon");
  const root = j(code);
  const warnings = [];

  // Remove: const { Builder, By } = require("selenium-webdriver");
  root
    .find(j.VariableDeclaration)
    .filter((p) => {
      const decl = p.node.declarations?.[0];
      const init = decl?.init;
      return (
        init &&
        init.type === "CallExpression" &&
        init.callee.type === "Identifier" &&
        init.callee.name === "require" &&
        init.arguments?.[0]?.type === "StringLiteral" &&
        init.arguments[0].value === "selenium-webdriver"
      );
    })
    .remove();

  // Remove: let driver = await new Builder().forBrowser("chrome").build();
  // We remove any variable declarator like: <id> = await <something>.build()
  root
    .find(j.VariableDeclarator)
    .filter((p) => {
      const init = p.node.init;
      if (!init || init.type !== "AwaitExpression") return false;
      const arg = init.argument;
      if (!arg || arg.type !== "CallExpression") return false;
      // matches ...build()
      const callee = arg.callee;
      return callee?.type === "MemberExpression" && callee.property?.name === "build";
    })
    .forEach((p) => {
      const idName = p.node.id?.name;
      if (idName === "driver") {
        // remove the whole variable declaration statement if it's only this declarator
        const varDecl = p.parentPath.parentPath;
        if (
          varDecl.node.type === "VariableDeclaration" &&
          varDecl.node.declarations.length === 1
        ) {
          j(varDecl).remove();
        } else {
          j(p).remove();
        }
      }
    });

  // Remove: await driver.quit();
  root
    .find(j.ExpressionStatement, {
      expression: {
        type: "AwaitExpression",
        argument: {
          type: "CallExpression",
          callee: {
            type: "MemberExpression",
            object: { type: "Identifier", name: "driver" },
            property: { type: "Identifier", name: "quit" },
          },
        },
      },
    })
    .remove();

  // If By is still referenced, warn (means you had patterns we didn't convert)
  const byRefs = root.find(j.Identifier, { name: "By" }).size();
  if (byRefs > 0) warnings.push(`seleniumCleanup: "By" still referenced in ${filePath}`);

  const driverRefs = root.find(j.Identifier, { name: "driver" }).size();
  if (driverRefs > 0) warnings.push(`seleniumCleanup: "driver" still referenced in ${filePath}`);

  return { code: root.toSource(), warnings };
}

module.exports = { name: "seleniumCleanup", run };
