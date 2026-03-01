const { test, expect } = require('@playwright/test');

test('migrated: 03-actions.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com/login');

    // Typing into inputs
    const usernameInput = page.locator('#username');
    await usernameInput.fill('tomsmith');

    const passwordInput = page.locator('#password');
    await passwordInput.fill('SuperSecretPassword!');

    // Pressing keyboard keys
    await passwordInput.press('Enter');

    // Clear an input
    await usernameInput.clear();

    // Click
    const loginBtn = page.locator('[type="submit"]');
    await loginBtn.click();

    // Get text
    const flashMsg = page.locator('#flash');
    const message = await flashMsg.textContent();
    console.log('Flash message:', message);

    // Get attribute
    const href = await page.locator('a').getAttribute('href');
    console.log('Link href:', href);

    // Check visibility
    const isVisible = await flashMsg.isVisible();
    console.log('Is visible:', isVisible);

    // Check enabled/disabled
    const isEnabled = await loginBtn.isEnabled();
    console.log('Button enabled:', isEnabled);

    // Submit form
    const form = page.locator('#login');
    await form.press('Enter');

    // Get tag name
    const tag = await loginBtn.evaluate((el) => el.tagName.toLowerCase());
    console.log('Tag name:', tag);

    // Get CSS value
    const color = await loginBtn.evaluate(
      (el, p) => getComputedStyle(el).getPropertyValue(p),
      'background-color',
    );
    console.log('Button color:', color);

    // Get size / location
    const rect = await loginBtn.boundingBox();
    console.log('Button rect:', rect);

    // Scroll element into view
    const footer = page.locator('footer');
    await footer.scrollIntoViewIfNeeded();

    // Screenshot of element
    const screenshot = await loginBtn.screenshot();
  } finally {
  }
});
