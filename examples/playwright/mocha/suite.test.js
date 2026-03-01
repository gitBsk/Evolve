const { test, expect } = require('@playwright/test');
const assert = require('assert');

const BASE_URL = 'https://the-internet.herokuapp.com';
const TIMEOUT = 10000;

test.describe('The Internet — Mocha Test Suite', () => {
  this.timeout(30000);

  let driver;

  test.beforeAll(async () => {});

  test.afterAll(async () => {});

  // ── Form Interactions ────────────────────────────────────────────────
  test.describe('Form Interactions', () => {
    test.beforeEach(async function ({ page }) {
      await page.goto(`${BASE_URL}/login`);
    });

    test.afterEach(async function ({ page }) {
      // Cleanup: navigate home
      await page.goto(BASE_URL);
    });

    test('should login with valid credentials', async function ({ page }) {
      const username = page.locator('#username');
      const password = page.locator('#password');
      const loginBtn = page.locator('[type="submit"]');

      await username.fill('tomsmith');
      await password.fill('SuperSecretPassword!');
      await loginBtn.click();

      const flash = await page.waitForSelector('#flash', {
        timeout: TIMEOUT,
      });
      const text = await flash.textContent();
      assert.include(text, 'You logged into a secure area!');
    });

    test('should show error for invalid credentials', async function ({
      page,
    }) {
      await page.locator('#username').fill('baduser');
      await page.locator('#password').fill('badpass');
      await page.locator('[type="submit"]').click();

      const error = page.locator('.flash.error');
      await expect(error).toBeVisible();
    });

    test.skip('should remember login across sessions', async function ({
      page,
    }) {
      // TODO: implement cookie-based session test
    });
  });

  // ── Dynamic Content ──────────────────────────────────────────────────
  test.describe('Dynamic Loading', () => {
    test('should wait for hidden element to appear', async function ({ page }) {
      await page.goto(`${BASE_URL}/dynamic_loading/2`);

      const start = page.locator('#start button');
      await start.click();

      const finish = await page.waitForSelector('#finish', {
        timeout: TIMEOUT,
      });
      await finish.waitFor({
        state: 'visible',
        timeout: TIMEOUT,
      });

      const text = await finish.textContent();
      assert.include(text, 'Hello World!');
    });

    test('should handle dynamically added elements', async function ({ page }) {
      await page.goto(`${BASE_URL}/dynamic_controls`);

      const removeBtn = page.locator('[onclick="swapCheckbox()"]');
      await removeBtn.click();

      // Wait for checkbox to disappear
      const checkbox = page.locator('#checkbox');
      await checkbox.waitFor({
        state: 'hidden',
        timeout: TIMEOUT,
      });

      await expect(checkbox).toBeHidden();
    });
  });

  // ── Navigation ──────────────────────────────────────────────────────
  test.describe('Navigation', () => {
    test('should navigate back and forward', async function ({ page }) {
      await page.goto(BASE_URL);
      await page.goto(`${BASE_URL}/login`);

      await page.goBack();
      assert.strictEqual(page.url(), `${BASE_URL}/`);

      await page.goForward();
      assert.include(page.url(), '/login');
    });

    test('should reload the page', async function ({ page }) {
      await page.goto(`${BASE_URL}/login`);
      await page.reload();
      assert.include(page.url(), '/login');
    });
  });

  // ── Dropdown ─────────────────────────────────────────────────────────
  test.describe('Dropdowns', () => {
    test('should select from a dropdown', async function ({ page }) {
      await page.goto(`${BASE_URL}/dropdown`);
      const dropdown = page.locator('#dropdown');
      await dropdown.selectOption({
        label: 'Option 1',
      });

      const selected = await dropdown.locator('option:checked').first();
      await expect(selected).toHaveText('Option 1');
    });
  });

  // ── Exclusive test (only this in isolation) ───────────────────────────
  test.describe('Checkboxes', () => {
    test.only('should check and uncheck a checkbox', async function ({ page }) {
      await page.goto(`${BASE_URL}/checkboxes`);

      const checkboxes = await page.locator('input[type="checkbox"]').all();
      const checkbox1 = checkboxes[0];
      const isChecked = await checkbox1.isChecked();

      // Toggle
      await checkbox1.click();
      assert.equal(await checkbox1.isChecked(), !isChecked);

      // Toggle back
      await checkbox1.click();
      assert.equal(await checkbox1.isChecked(), isChecked);
    });
  });
});
