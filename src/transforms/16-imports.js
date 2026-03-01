/**
 * Transform 16: Import Cleanup & Playwright Import Injection
 *
 * Removes all Selenium-related imports and adds the correct @playwright/test import.
 *
 * Removed (CJS require):
 *   require('selenium-webdriver')
 *   require('selenium-webdriver/chrome')
 *   require('selenium-webdriver/firefox')
 *   require('selenium-webdriver/edge')
 *   require('selenium-webdriver/safari')
 *   require('selenium-webdriver/lib/select')
 *   require('selenium-webdriver/lib/until')
 *   require('selenium-webdriver/lib/by')
 *
 * Removed (ESM import):
 *   import { … } from 'selenium-webdriver'
 *   import { … } from 'selenium-webdriver/…'
 *
 * Added:
 *   const { test, expect } = require('@playwright/test')  — CJS
 *   import { test, expect } from '@playwright/test'       — ESM
 */

const jscodeshift = require('jscodeshift');
const { isESModule } = require('../utils/ast-helpers');

const j = jscodeshift.withParser('babylon');

const SELENIUM_PACKAGES = [
  'selenium-webdriver',
  'selenium-webdriver/chrome',
  'selenium-webdriver/firefox',
  'selenium-webdriver/edge',
  'selenium-webdriver/safari',
  'selenium-webdriver/lib/select',
  'selenium-webdriver/lib/until',
  'selenium-webdriver/lib/by',
  'selenium-webdriver/lib/capabilities',
  'selenium-webdriver/lib/logging',
  '@selenium-devtools/v85',
  'webdriver',
  'wd',
];

function isSeleniumSource(value) {
  return SELENIUM_PACKAGES.some((pkg) => value === pkg || value.startsWith(pkg + '/'));
}

function run(code) {
  const root = j(code);
  const warnings = [];
  const esm = isESModule(root, j);

  // ── 1. Remove Selenium CJS require() declarations ─────────────────────
  root
    .find(j.VariableDeclaration)
    .filter((p) => {
      return p.node.declarations.some((decl) => {
        const init = decl.init;
        if (!init) return false;
        if (
          init.type === 'CallExpression' &&
          init.callee.name === 'require' &&
          init.arguments?.[0]
        ) {
          const srcNode = init.arguments[0];
          const src = srcNode.type === 'StringLiteral' ? srcNode.value : srcNode.value;
          return isSeleniumSource(src || '');
        }
        return false;
      });
    })
    .remove();

  // ── 2. Remove Selenium ESM imports ───────────────────────────────────
  root
    .find(j.ImportDeclaration)
    .filter((p) => isSeleniumSource(p.node.source?.value || ''))
    .remove();

  // ── 3. Check if @playwright/test import already exists ────────────────
  const hasPlaywrightCJS =
    root
      .find(j.CallExpression, { callee: { name: 'require' } })
      .filter((p) => {
        const arg = p.node.arguments?.[0];
        return arg && (arg.type === 'StringLiteral' || arg.type === 'Literal') && arg.value === '@playwright/test';
      })
      .size() > 0;

  const hasPlaywrightESM =
    root
      .find(j.ImportDeclaration)
      .filter((p) => p.node.source?.value === '@playwright/test')
      .size() > 0;

  if (hasPlaywrightCJS || hasPlaywrightESM) {
    return { code: root.toSource(), warnings };
  }

  // ── 4. Add @playwright/test import at the top ─────────────────────────
  if (esm) {
    const importDecl = j.importDeclaration(
      [
        j.importSpecifier(j.identifier('test'), j.identifier('test')),
        j.importSpecifier(j.identifier('expect'), j.identifier('expect')),
      ],
      j.stringLiteral('@playwright/test')
    );
    root.get().node.program.body.unshift(importDecl);
  } else {
    const requireDecl = j.variableDeclaration('const', [
      j.variableDeclarator(
        j.objectPattern([
          j.objectProperty.from({
            key: j.identifier('test'),
            value: j.identifier('test'),
            shorthand: true,
          }),
          j.objectProperty.from({
            key: j.identifier('expect'),
            value: j.identifier('expect'),
            shorthand: true,
          }),
        ]),
        j.callExpression(j.identifier('require'), [j.stringLiteral('@playwright/test')])
      ),
    ]);
    root.get().node.program.body.unshift(requireDecl);
  }

  return { code: root.toSource(), warnings };
}

module.exports = { name: '16-imports', run };
