/**
 * LoginPage — Selenium Page Object
 *
 * Encapsulates all interactions with the login page.
 */

const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class LoginPage extends BasePage {
  constructor(driver) {
    super(driver, 'https://the-internet.herokuapp.com');

    // Locators defined as class properties
    this.usernameLocator = By.id('username');
    this.passwordLocator = By.id('password');
    this.loginBtnLocator = By.css('[type="submit"]');
    this.flashMessageLocator = By.css('#flash');
    this.errorLocator = By.css('.flash.error');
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
    const el = await this.driver.findElement(this.usernameLocator);
    await el.clear();
    await el.sendKeys(username);
    return this;
  }

  /**
   * Enter password into the input field.
   * @param {string} password
   */
  async enterPassword(password) {
    const el = await this.driver.findElement(this.passwordLocator);
    await el.clear();
    await el.sendKeys(password);
    return this;
  }

  /**
   * Click the login button.
   */
  async clickLogin() {
    const btn = await this.driver.findElement(this.loginBtnLocator);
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
    return await el.getText();
  }

  /**
   * Check if error message is displayed.
   */
  async hasError() {
    try {
      const el = await this.driver.findElement(this.errorLocator);
      return await el.isDisplayed();
    } catch {
      return false;
    }
  }

  /**
   * Check if the login button is enabled.
   */
  async isLoginButtonEnabled() {
    const btn = await this.driver.findElement(this.loginBtnLocator);
    return await btn.isEnabled();
  }

  /**
   * Get the login button text.
   */
  async getLoginButtonText() {
    const btn = await this.driver.findElement(this.loginBtnLocator);
    return await btn.getText();
  }
}

module.exports = LoginPage;
