const { test, expect } = require('@playwright/test');
const assert = require('assert');

test('migrated: 05-assertions.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com/login');

    const loginBtn = page.locator('[type="submit"]');
    await loginBtn.click();

    const flashEl = page.locator('#flash');

    // Text assertions
    const text = await flashEl.textContent();
    assert.include(text, 'Your username is invalid');

    // Equality assertions
    await expect(flashEl).toHaveText('Your username is invalid!');
    await expect(page).toHaveTitle('The Internet');

    // URL assertions
    assert.strictEqual(page.url(), 'https://the-internet.herokuapp.com/login');

    // Boolean assertions
    await expect(flashEl).toBeVisible();
    await expect(loginBtn).not.toBeChecked();

    // Enabled state
    await expect(loginBtn).toBeEnabled();

    // Attribute assertion
    const type = await loginBtn.getAttribute('type');
    assert.equal(type, 'submit');

    // Not equal
    assert.notEqual(await page.title(), 'Wrong Title');

    // ok (truthy)
    await expect(flashEl).toBeVisible();
  } finally {
  }
});
