/**
 * Transform 13: Cookies
 *
 * Converts Selenium cookie management to Playwright context equivalents.
 *
 * Patterns:
 *   driver.manage().addCookie({ name, value })   → context.addCookies([{ name, value, url: page.url() }])
 *   driver.manage().getCookies()                 → context.cookies()
 *   driver.manage().getCookieNamed(name)         → (context.cookies()).find(c => c.name === name)
 *   driver.manage().deleteCookie(name)           → context.clearCookies() [with warning]
 *   driver.manage().deleteAllCookies()           → context.clearCookies()
 */

const jscodeshift = require('jscodeshift');
const { isDriverExpression } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

function isManageCall(node) {
  return (
    node &&
    node.type === 'CallExpression' &&
    node.callee?.type === 'MemberExpression' &&
    node.callee.property?.name === 'manage' &&
    isDriverExpression(node.callee.object)
  );
}

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // ── driver.manage().X() patterns ─────────────────────────────────────
  root
    .find(j.CallExpression, {
      callee: {
        type: 'MemberExpression',
        object: { type: 'CallExpression' },
      },
    })
    .filter((p) => isManageCall(p.node.callee.object))
    .forEach((p) => {
      const method = p.node.callee.property?.name;
      const args = p.node.arguments || [];

      switch (method) {
        case 'addCookie': {
          // driver.manage().addCookie({ name, value }) → context.addCookies([{ name, value, url: page.url() }])
          const cookieObj = args[0];
          let props = [];

          if (cookieObj && cookieObj.type === 'ObjectExpression') {
            props = [...cookieObj.properties];
            // Add url if not present
            const hasUrl = props.some(
              (prop) => prop.key && (prop.key.name === 'url' || prop.key.value === 'url')
            );
            if (!hasUrl) {
              props.push(
                j.objectProperty(
                  j.identifier('url'),
                  j.callExpression(j.memberExpression(j.identifier('page'), j.identifier('url')), [])
                )
              );
            }
          }

          const newCookieObj = j.objectExpression(props);
          p.node.callee = j.memberExpression(j.identifier('context'), j.identifier('addCookies'));
          p.node.arguments = [j.arrayExpression([newCookieObj])];
          break;
        }

        case 'getCookies':
          p.node.callee = j.memberExpression(j.identifier('context'), j.identifier('cookies'));
          p.node.arguments = [];
          break;

        case 'getCookieNamed': {
          // context.cookies().then(cookies => cookies.find(c => c.name === name))
          const nameArg = args[0];
          const cookiesCall = j.callExpression(
            j.memberExpression(j.identifier('context'), j.identifier('cookies')),
            []
          );
          const cParam = j.identifier('c');
          const findFn = j.arrowFunctionExpression(
            [cParam],
            j.binaryExpression(
              '===',
              j.memberExpression(cParam, j.identifier('name')),
              nameArg || j.stringLiteral('')
            )
          );
          const findCall = j.callExpression(
            j.memberExpression(
              j.awaitExpression(cookiesCall),
              j.identifier('find')
            ),
            [findFn]
          );
          p.replace(findCall);
          warnings.push(`cookies: getCookieNamed wrapped in await context.cookies().find() in ${filePath}`);
          break;
        }

        case 'deleteCookie':
          warnings.push(
            `cookies: deleteCookie() → Playwright clears all cookies. ` +
              `Use context.clearCookies() or filter/re-set manually in ${filePath}`
          );
          p.node.callee = j.memberExpression(j.identifier('context'), j.identifier('clearCookies'));
          p.node.arguments = [];
          break;

        case 'deleteAllCookies':
          p.node.callee = j.memberExpression(j.identifier('context'), j.identifier('clearCookies'));
          p.node.arguments = [];
          break;

        // setTimeouts and window() are handled by other transforms — skip silently
        case 'setTimeouts':
        case 'window':
          break;

        default:
          warnings.push(`cookies: Unhandled manage().${method}() in ${filePath}`);
          break;
      }
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '13-cookies', run };
