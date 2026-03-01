/**
 * BasePage — Selenium Page Object Model
 *
 * All page objects extend this base class which encapsulates
 * the WebDriver instance and common shared behaviors.
 */

const { until } = require('selenium-webdriver');

const DEFAULT_TIMEOUT = 10000;

class BasePage {
  /**
   * @param {import('selenium-webdriver').WebDriver} driver
   * @param {string} baseUrl
   */
  constructor(driver, baseUrl = '') {
    this.driver = driver;
    this.baseUrl = baseUrl;
    this.timeout = DEFAULT_TIMEOUT;
  }

  /**
   * Navigate to the page's URL.
   */
  async open(path = '') {
    await this.driver.get(`${this.baseUrl}${path}`);
    return this;
  }

  /**
   * Get the current page title.
   */
  async getTitle() {
    return await this.driver.getTitle();
  }

  /**
   * Get the current URL.
   */
  async getCurrentUrl() {
    return await this.driver.getCurrentUrl();
  }

  /**
   * Wait for an element to be visible and return it.
   * @param {import('selenium-webdriver').By} locator
   */
  async waitForElement(locator) {
    return await this.driver.wait(until.elementLocated(locator), this.timeout);
  }

  /**
   * Wait for an element to be visible.
   * @param {import('selenium-webdriver').WebElement} element
   */
  async waitForVisible(element) {
    await this.driver.wait(until.elementIsVisible(element), this.timeout);
    return element;
  }

  /**
   * Scroll element into view.
   * @param {import('selenium-webdriver').WebElement} element
   */
  async scrollIntoView(element) {
    await this.driver.executeScript('arguments[0].scrollIntoView(true)', element);
  }

  /**
   * Take a screenshot and return base64 string.
   */
  async takeScreenshot() {
    return await this.driver.takeScreenshot();
  }

  /**
   * Wait for URL to contain a string.
   * @param {string} urlPart
   */
  async waitForUrlContaining(urlPart) {
    await this.driver.wait(until.urlContains(urlPart), this.timeout);
  }

  /**
   * Execute JavaScript in the browser context.
   * @param {string} script
   * @param {...*} args
   */
  async executeScript(script, ...args) {
    return await this.driver.executeScript(script, ...args);
  }
}

module.exports = BasePage;
