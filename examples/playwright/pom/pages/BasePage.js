const { test, expect } = require('@playwright/test');

const DEFAULT_TIMEOUT = 10000;

class BasePage {
  /**
   * @param {import('selenium-webdriver').WebDriver} driver
   * @param {string} baseUrl
   */
  constructor(page, baseUrl = '') {
    this.page = page;
    this.baseUrl = baseUrl;
    this.timeout = DEFAULT_TIMEOUT;
  }

  /**
   * Navigate to the page's URL.
   */
  async open(path = '') {
    await this.page.get(`${this.baseUrl}${path}`);
    return this;
  }

  /**
   * Get the current page title.
   */
  async getTitle() {
    return await this.page.getTitle();
  }

  /**
   * Get the current URL.
   */
  async getCurrentUrl() {
    return await this.page.getCurrentUrl();
  }

  /**
   * Wait for an element to be visible and return it.
   * @param {import('selenium-webdriver').By} locator
   */
  async waitForElement(locator) {
    return await this.page.wait(until.elementLocated(locator), this.timeout);
  }

  /**
   * Wait for an element to be visible.
   * @param {import('selenium-webdriver').WebElement} element
   */
  async waitForVisible(element) {
    await this.page.wait(until.elementIsVisible(element), this.timeout);
    return element;
  }

  /**
   * Scroll element into view.
   * @param {import('selenium-webdriver').WebElement} element
   */
  async scrollIntoView(element) {
    await this.page.executeScript('arguments[0].scrollIntoView(true)', element);
  }

  /**
   * Take a screenshot and return base64 string.
   */
  async takeScreenshot() {
    return await this.page.screenshot();
  }

  /**
   * Wait for URL to contain a string.
   * @param {string} urlPart
   */
  async waitForUrlContaining(urlPart) {
    await this.page.wait(until.urlContains(urlPart), this.timeout);
  }

  /**
   * Execute JavaScript in the browser context.
   * @param {string} script
   * @param {...*} args
   */
  async executeScript(script, ...args) {
    return await this.page.executeScript(script, ...args);
  }
}

module.exports = BasePage;
