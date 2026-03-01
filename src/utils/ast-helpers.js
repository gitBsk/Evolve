/**
 * Shared AST utility helpers for Selenium → Playwright transforms.
 * All helpers assume the babylon (Babel) parser is in use via jscodeshift.
 */

/** Driver variable names commonly used in Selenium tests */
const DRIVER_NAMES = new Set(['driver', 'browser', 'wd', 'webdriver']);

/**
 * Returns true if node is a bare driver identifier (driver / browser / wd).
 */
function isDriverIdentifier(node) {
  return node && node.type === 'Identifier' && DRIVER_NAMES.has(node.name);
}

/**
 * Returns true if node is this.driver or this.browser.
 */
function isThisDriverExpression(node) {
  return (
    node &&
    node.type === 'MemberExpression' &&
    node.object.type === 'ThisExpression' &&
    node.property.type === 'Identifier' &&
    DRIVER_NAMES.has(node.property.name)
  );
}

/**
 * Returns true if node is driver.X or this.driver.X (any driver-like object).
 */
function isDriverExpression(node) {
  return isDriverIdentifier(node) || isThisDriverExpression(node);
}

/**
 * Returns true if node is a MemberExpression call on driver: driver.method() or this.driver.method().
 */
function isDriverCall(node, method) {
  if (!node || node.type !== 'CallExpression') return false;
  const { callee } = node;
  if (!callee || callee.type !== 'MemberExpression') return false;
  if (method && callee.property.name !== method) return false;
  return isDriverExpression(callee.object);
}

/**
 * Returns true if node is a By.xxx() call expression.
 */
function isByCall(node) {
  return (
    node &&
    node.type === 'CallExpression' &&
    node.callee &&
    node.callee.type === 'MemberExpression' &&
    node.callee.object &&
    node.callee.object.type === 'Identifier' &&
    (node.callee.object.name === 'By' || node.callee.object.name === 'by') &&
    node.callee.property &&
    node.callee.property.type === 'Identifier'
  );
}

/**
 * Converts a By.xxx() call to a Playwright selector string.
 * Returns a jscodeshift AST StringLiteral node.
 */
function byCallToSelector(j, byCall) {
  const method = byCall.callee.property.name;
  const arg = byCall.arguments && byCall.arguments[0];

  const str = (value) => j.stringLiteral(value);
  const template = (value) =>
    j.templateLiteral([j.templateElement({ raw: value, cooked: value }, true)], []);

  if (!arg) return str('');

  switch (method) {
    case 'css':
    case 'cssSelector':
      return arg; // pass-through as-is

    case 'id':
      if (arg.type === 'StringLiteral' || arg.type === 'Literal')
        return str(`#${arg.value}`);
      // dynamic: '#' + id
      return j.binaryExpression('+', str('#'), arg);

    case 'name':
      if (arg.type === 'StringLiteral' || arg.type === 'Literal')
        return str(`[name="${arg.value}"]`);
      return j.templateLiteral(
        [
          j.templateElement({ raw: '[name="', cooked: '[name="' }, false),
          j.templateElement({ raw: '"]', cooked: '"]' }, true),
        ],
        [arg]
      );

    case 'className':
    case 'class':
      if (arg.type === 'StringLiteral' || arg.type === 'Literal')
        return str(`.${arg.value}`);
      return j.binaryExpression('+', str('.'), arg);

    case 'tagName':
    case 'tag':
      return arg;

    case 'xpath':
      if (arg.type === 'StringLiteral' || arg.type === 'Literal')
        return str(`xpath=${arg.value}`);
      return j.binaryExpression('+', str('xpath='), arg);

    case 'linkText':
      // page.getByText(text, { exact: true }) - return a special marker object
      // Caller must handle this case
      return { _byLinkText: true, arg, exact: true };

    case 'partialLinkText':
      return { _byLinkText: true, arg, exact: false };

    case 'role':
      return { _byRole: true, arg };

    case 'dataTestId':
    case 'testId':
      if (arg.type === 'StringLiteral' || arg.type === 'Literal')
        return str(`[data-testid="${arg.value}"]`);
      return j.templateLiteral(
        [
          j.templateElement({ raw: '[data-testid="', cooked: '[data-testid="' }, false),
          j.templateElement({ raw: '"]', cooked: '"]' }, true),
        ],
        [arg]
      );

    case 'placeholder':
      // page.getByPlaceholder(text)
      return { _byPlaceholder: true, arg };

    case 'label':
      return { _byLabel: true, arg };

    default:
      return arg; // fallback: pass argument through
  }
}

/**
 * Build a Playwright locator call from a driver expression and selector.
 * Handles special cases like linkText → getByText, role → getByRole.
 *
 * @param {object} j - jscodeshift instance
 * @param {object} pageExpr - AST node for the page object (j.identifier('page') or j.memberExpression(j.thisExpression(), j.identifier('page')))
 * @param {object} selector - result from byCallToSelector
 * @returns {object} - AST CallExpression for page.locator(...) or page.getByText(...) etc.
 */
function buildLocatorCall(j, pageExpr, selector) {
  if (selector && selector._byLinkText) {
    const args = [selector.arg];
    if (selector.exact) {
      args.push(j.objectExpression([
        j.objectProperty(j.identifier('exact'), j.booleanLiteral(true)),
      ]));
    }
    return j.callExpression(
      j.memberExpression(pageExpr, j.identifier('getByText')),
      args
    );
  }

  if (selector && selector._byRole) {
    return j.callExpression(
      j.memberExpression(pageExpr, j.identifier('getByRole')),
      [selector.arg]
    );
  }

  if (selector && selector._byPlaceholder) {
    return j.callExpression(
      j.memberExpression(pageExpr, j.identifier('getByPlaceholder')),
      [selector.arg]
    );
  }

  if (selector && selector._byLabel) {
    return j.callExpression(
      j.memberExpression(pageExpr, j.identifier('getByLabel')),
      [selector.arg]
    );
  }

  return j.callExpression(
    j.memberExpression(pageExpr, j.identifier('locator')),
    [selector]
  );
}

/**
 * Given a driver expression node, return the equivalent page expression node.
 * driver → page
 * this.driver → this.page
 */
function driverExprToPageExpr(j, node) {
  if (isThisDriverExpression(node)) {
    return j.memberExpression(j.thisExpression(), j.identifier('page'));
  }
  return j.identifier('page');
}

/**
 * Detect whether a file uses ES module syntax (import/export).
 */
function isESModule(root, j) {
  return (
    root.find(j.ImportDeclaration).size() > 0 ||
    root.find(j.ExportDefaultDeclaration).size() > 0 ||
    root.find(j.ExportNamedDeclaration).size() > 0
  );
}

/**
 * Returns true if the node is a function (any kind) - used to check async.
 */
function isFunctionNode(node) {
  return (
    node &&
    (node.type === 'FunctionExpression' ||
      node.type === 'ArrowFunctionExpression' ||
      node.type === 'FunctionDeclaration')
  );
}

/**
 * Ensures a function/arrow-function node is async.
 */
function ensureAsync(node) {
  if (isFunctionNode(node)) node.async = true;
}

/**
 * Add `{ page }` as the first parameter to a function if not already present.
 * Handles FunctionExpression and ArrowFunctionExpression.
 */
function addPageParam(j, fnNode) {
  if (!isFunctionNode(fnNode)) return;
  const pagePattern = j.objectPattern([
    j.objectProperty.from({
      key: j.identifier('page'),
      value: j.identifier('page'),
      shorthand: true,
    }),
  ]);
  // Only add if no { page } pattern already present
  const hasPage = fnNode.params.some(
    (p) =>
      p.type === 'ObjectPattern' &&
      p.properties.some((prop) => prop.key && prop.key.name === 'page')
  );
  if (!hasPage) {
    fnNode.params = [pagePattern];
  }
  ensureAsync(fnNode);
}

/**
 * Build member expression from a dot-separated string path.
 * e.g. buildMember(j, 'test', 'describe') → j.memberExpression(identifier('test'), identifier('describe'))
 */
function buildMember(j, ...parts) {
  return parts.reduce((acc, part) =>
    acc === null ? j.identifier(part) : j.memberExpression(acc, j.identifier(part)),
    null
  );
}

module.exports = {
  DRIVER_NAMES,
  isDriverIdentifier,
  isThisDriverExpression,
  isDriverExpression,
  isDriverCall,
  isByCall,
  byCallToSelector,
  buildLocatorCall,
  driverExprToPageExpr,
  isESModule,
  isFunctionNode,
  ensureAsync,
  addPageParam,
  buildMember,
};
