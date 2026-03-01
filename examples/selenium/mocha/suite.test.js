/**
 * Mocha Test Suite — Various Selenium Patterns
 *
 * Demonstrates Mocha describe/it/before/after hooks,
 * skip/only, nested suites, and context blocks.
 */

const { Builder, By, until } = require('selenium-webdriver');
const assert = require('assert');

const BASE_URL = 'https://the-internet.herokuapp.com';
const TIMEOUT = 10000;

describe('The Internet — Mocha Test Suite', function () {
  this.timeout(30000);

  let driver;

  before(async function () {
    driver = await new Builder().forBrowser('chrome').build();
    await driver.manage().setTimeouts({ implicit: 5000 });
  });

  after(async function () {
    await driver.quit();
  });

  // ── Form Interactions ────────────────────────────────────────────────
  describe('Form Interactions', function () {
    beforeEach(async function () {
      await driver.get(`${BASE_URL}/login`);
    });

    afterEach(async function () {
      // Cleanup: navigate home
      await driver.get(BASE_URL);
    });

    it('should login with valid credentials', async function () {
      const username = await driver.findElement(By.id('username'));
      const password = await driver.findElement(By.id('password'));
      const loginBtn = await driver.findElement(By.css('[type="submit"]'));

      await username.sendKeys('tomsmith');
      await password.sendKeys('SuperSecretPassword!');
      await loginBtn.click();

      const flash = await driver.wait(
        until.elementLocated(By.css('#flash')),
        TIMEOUT
      );
      const text = await flash.getText();
      assert.include(text, 'You logged into a secure area!');
    });

    it('should show error for invalid credentials', async function () {
      await driver.findElement(By.id('username')).sendKeys('baduser');
      await driver.findElement(By.id('password')).sendKeys('badpass');
      await driver.findElement(By.css('[type="submit"]')).click();

      const error = await driver.findElement(By.css('.flash.error'));
      assert.isTrue(await error.isDisplayed());
    });

    it.skip('should remember login across sessions', async function () {
      // TODO: implement cookie-based session test
    });
  });

  // ── Dynamic Content ──────────────────────────────────────────────────
  context('Dynamic Loading', function () {
    it('should wait for hidden element to appear', async function () {
      await driver.get(`${BASE_URL}/dynamic_loading/2`);

      const start = await driver.findElement(By.css('#start button'));
      await start.click();

      const finish = await driver.wait(
        until.elementLocated(By.css('#finish')),
        TIMEOUT
      );
      await driver.wait(until.elementIsVisible(finish), TIMEOUT);

      const text = await finish.getText();
      assert.include(text, 'Hello World!');
    });

    it('should handle dynamically added elements', async function () {
      await driver.get(`${BASE_URL}/dynamic_controls`);

      const removeBtn = await driver.findElement(By.css('[onclick="swapCheckbox()"]'));
      await removeBtn.click();

      // Wait for checkbox to disappear
      const checkbox = await driver.findElement(By.css('#checkbox'));
      await driver.wait(until.elementIsNotVisible(checkbox), TIMEOUT);

      assert.isFalse(await checkbox.isDisplayed());
    });
  });

  // ── Navigation ──────────────────────────────────────────────────────
  describe('Navigation', function () {
    it('should navigate back and forward', async function () {
      await driver.get(BASE_URL);
      await driver.get(`${BASE_URL}/login`);

      await driver.navigate().back();
      assert.strictEqual(await driver.getCurrentUrl(), `${BASE_URL}/`);

      await driver.navigate().forward();
      assert.include(await driver.getCurrentUrl(), '/login');
    });

    it('should reload the page', async function () {
      await driver.get(`${BASE_URL}/login`);
      await driver.navigate().refresh();
      assert.include(await driver.getCurrentUrl(), '/login');
    });
  });

  // ── Dropdown ─────────────────────────────────────────────────────────
  describe('Dropdowns', function () {
    it('should select from a dropdown', async function () {
      const { Select } = require('selenium-webdriver/lib/select');

      await driver.get(`${BASE_URL}/dropdown`);
      const dropdown = await driver.findElement(By.id('dropdown'));
      const sel = new Select(dropdown);
      await sel.selectByVisibleText('Option 1');

      const selected = await sel.getFirstSelectedOption();
      assert.equal(await selected.getText(), 'Option 1');
    });
  });

  // ── Exclusive test (only this in isolation) ───────────────────────────
  describe('Checkboxes', function () {
    it.only('should check and uncheck a checkbox', async function () {
      await driver.get(`${BASE_URL}/checkboxes`);

      const checkboxes = await driver.findElements(By.css('input[type="checkbox"]'));
      const checkbox1 = checkboxes[0];
      const isChecked = await checkbox1.isSelected();

      // Toggle
      await checkbox1.click();
      assert.equal(await checkbox1.isSelected(), !isChecked);

      // Toggle back
      await checkbox1.click();
      assert.equal(await checkbox1.isSelected(), isChecked);
    });
  });
});
