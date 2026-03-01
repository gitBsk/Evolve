/**
 * Transform 02: Page Object Model
 *
 * Converts class-based Selenium Page Objects to Playwright Page Objects.
 *
 * Patterns handled:
 *   - constructor(driver) { this.driver = driver } → constructor(page) { this.page = page }
 *   - constructor(driver, url) → constructor(page, url)
 *   - All this.driver references in class body → this.page
 *   - new SomePage(driver) call sites → new SomePage(page)
 *   - BasePage class extension preserved
 *   - super(driver) → super(page)
 */

const jscodeshift = require('jscodeshift');
const { DRIVER_NAMES, isDriverIdentifier, isThisDriverExpression } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── 1. Find all classes with a constructor that takes a driver param ──
  root.find(j.ClassDeclaration).forEach((classPath) => {
    const classBody = classPath.node.body && classPath.node.body.body;
    if (!classBody) return;

    // Find constructor
    const ctorMethod = classBody.find(
      (m) => m.type === 'ClassMethod' && m.kind === 'constructor'
    );
    if (!ctorMethod) return;

    // Find which param index is the driver
    const params = ctorMethod.params || [];
    const driverParamIndex = params.findIndex(
      (p) => p.type === 'Identifier' && DRIVER_NAMES.has(p.name)
    );

    if (driverParamIndex === -1) return; // No driver param found

    const driverParamName = params[driverParamIndex].name;

    // Rename the driver parameter to 'page'
    params[driverParamIndex] = j.identifier('page');

    // ── 2. Walk entire class body, rename this.driver → this.page ──
    j(classPath.node.body)
      .find(j.MemberExpression, {
        object: { type: 'ThisExpression' },
        property: { type: 'Identifier' },
      })
      .filter((p) => DRIVER_NAMES.has(p.node.property.name))
      .forEach((p) => {
        p.node.property.name = 'page';
      });

    // ── 3. Within the constructor body, rename bare 'driver' identifier references
    //       (e.g. this.page = driver → this.page = page)
    j(ctorMethod.body)
      .find(j.Identifier)
      .filter((p) => {
        // Only rename if it's the driver param name being used as a value
        if (p.node.name !== driverParamName) return false;
        // Don't rename if it's a property key
        const parent = p.parentPath && p.parentPath.node;
        if (!parent) return false;
        if (parent.type === 'MemberExpression' && parent.property === p.node) return false;
        if (parent.type === 'ObjectProperty' && parent.key === p.node && !parent.computed) return false;
        return true;
      })
      .forEach((p) => {
        p.node.name = 'page';
      });

    // ── 4. Fix super(driver) → super(page) in constructor ──
    j(ctorMethod.body)
      .find(j.CallExpression, {
        callee: { type: 'Super' },
      })
      .forEach((p) => {
        p.node.arguments = p.node.arguments.map((arg) => {
          if (arg.type === 'Identifier' && DRIVER_NAMES.has(arg.name)) {
            return j.identifier('page');
          }
          return arg;
        });
      });
  });

  // ── 5. Convert new PageObject(driver) call sites → new PageObject(page) ──
  root
    .find(j.NewExpression)
    .forEach((p) => {
      p.node.arguments = p.node.arguments.map((arg) => {
        if (isDriverIdentifier(arg)) return j.identifier('page');
        return arg;
      });
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '02-page-objects', run };
