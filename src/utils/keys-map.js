/**
 * Maps Selenium WebDriver Key constants to Playwright key names.
 * @see https://playwright.dev/docs/api/class-keyboard
 * @see https://www.selenium.dev/selenium/docs/api/javascript/module/selenium-webdriver/index_exports_Key.html
 */
const SELENIUM_TO_PLAYWRIGHT_KEYS = {
  NULL: 'Null',
  CANCEL: 'Cancel',
  HELP: 'Help',
  BACK_SPACE: 'Backspace',
  TAB: 'Tab',
  CLEAR: 'Clear',
  RETURN: 'Enter',
  ENTER: 'Enter',
  SHIFT: 'Shift',
  CONTROL: 'Control',
  ALT: 'Alt',
  PAUSE: 'Pause',
  ESCAPE: 'Escape',
  SPACE: 'Space',
  PAGE_UP: 'PageUp',
  PAGE_DOWN: 'PageDown',
  END: 'End',
  HOME: 'Home',
  ARROW_LEFT: 'ArrowLeft',
  LEFT: 'ArrowLeft',
  ARROW_UP: 'ArrowUp',
  UP: 'ArrowUp',
  ARROW_RIGHT: 'ArrowRight',
  RIGHT: 'ArrowRight',
  ARROW_DOWN: 'ArrowDown',
  DOWN: 'ArrowDown',
  INSERT: 'Insert',
  DELETE: 'Delete',
  SEMICOLON: ';',
  EQUALS: '=',
  NUMPAD0: 'Numpad0',
  NUMPAD1: 'Numpad1',
  NUMPAD2: 'Numpad2',
  NUMPAD3: 'Numpad3',
  NUMPAD4: 'Numpad4',
  NUMPAD5: 'Numpad5',
  NUMPAD6: 'Numpad6',
  NUMPAD7: 'Numpad7',
  NUMPAD8: 'Numpad8',
  NUMPAD9: 'Numpad9',
  MULTIPLY: 'NumpadMultiply',
  ADD: 'NumpadAdd',
  SEPARATOR: 'NumpadDecimal',
  SUBTRACT: 'NumpadSubtract',
  DECIMAL: 'NumpadDecimal',
  DIVIDE: 'NumpadDivide',
  F1: 'F1',
  F2: 'F2',
  F3: 'F3',
  F4: 'F4',
  F5: 'F5',
  F6: 'F6',
  F7: 'F7',
  F8: 'F8',
  F9: 'F9',
  F10: 'F10',
  F11: 'F11',
  F12: 'F12',
  META: 'Meta',
  COMMAND: 'Meta',
  ZENKAKU_HANKAKU: 'ZenkakuHankaku',
};

/**
 * Resolve a Selenium Key expression to a Playwright key string.
 * Handles: Key.ENTER, Keys.ENTER, selenium.Key.ENTER
 * Returns null if not resolvable statically.
 */
function resolveKeyConstant(node) {
  if (!node) return null;

  // Key.ENTER or Keys.ENTER
  if (
    node.type === 'MemberExpression' &&
    !node.computed &&
    node.object.type === 'Identifier' &&
    (node.object.name === 'Key' || node.object.name === 'Keys') &&
    node.property.type === 'Identifier'
  ) {
    return SELENIUM_TO_PLAYWRIGHT_KEYS[node.property.name] || null;
  }

  return null;
}

module.exports = { SELENIUM_TO_PLAYWRIGHT_KEYS, resolveKeyConstant };
