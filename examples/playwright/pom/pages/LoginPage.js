const { test, expect } = require('@playwright/test');
const BasePage = require('./BasePage');

class LoginPage extends BasePage {
  constructor(page) {
    super(page, 'https://the-internet.herokuapp.com');

    // Locators defined as class properties
    this.usernameLocator = '#username';
    this.passwordLocator = '#password';
    this.loginBtnLocator = '[type="submit"]';
    this.flashMessageLocator = '#flash';
    this.errorLocator = '.flash.error';
  }

  /**
   * Navigate to the login page.
   */
  async goto() {
    await this.open('/login');
    return this;
  }

  /**
   * Enter username into the input field.
   * @param {string} username
   */
  async enterUsername(username) {
    const el = await this.page.locator(this.usernameLocator);
    await el.clear();
    await el.fill(username);
    return this;
  }

  /**
   * Enter password into the input field.
   * @param {string} password
   */
  async enterPassword(password) {
    const el = await this.page.locator(this.passwordLocator);
    await el.clear();
    await el.fill(password);
    return this;
  }

  /**
   * Click the login button.
   */
  async clickLogin() {
    const btn = await this.page.locator(this.loginBtnLocator);
    await btn.click();
    return this;
  }

  /**
   * Perform a full login in one step.
   * @param {string} username
   * @param {string} password
   */
  async login(username, password) {
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.clickLogin();
    return this;
  }

  /**
   * Get the flash message text (success or error).
   */
  async getFlashMessage() {
    const el = await this.waitForElement(this.flashMessageLocator);
    return await el.textContent();
  }

  /**
   * Check if error message is displayed.
   */
  async hasError() {
    try {
      const el = await this.page.locator(this.errorLocator);
      return await el.isVisible();
    } catch {
      return false;
    }
  }

  /**
   * Check if the login button is enabled.
   */
  async isLoginButtonEnabled() {
    const btn = await this.page.locator(this.loginBtnLocator);
    return await btn.isEnabled();
  }

  /**
   * Get the login button text.
   */
  async getLoginButtonText() {
    const btn = await this.page.locator(this.loginBtnLocator);
    return await btn.textContent();
  }
}

module.exports = LoginPage;
