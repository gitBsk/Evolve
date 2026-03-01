/**
 * DashboardPage — Selenium Page Object
 *
 * Represents the dashboard/secure area after successful login.
 */

const { By } = require('selenium-webdriver');
const BasePage = require('./BasePage');

class DashboardPage extends BasePage {
  constructor(driver) {
    super(driver, 'https://the-internet.herokuapp.com');

    this.logoutBtnLocator = By.css('.button.secondary');
    this.headingLocator = By.css('h2');
    this.navLinksLocator = By.css('#content ul li a');
    this.flashSuccessLocator = By.css('.flash.success');
  }

  /**
   * Navigate directly to the secure area.
   */
  async goto() {
    await this.open('/secure');
    return this;
  }

  /**
   * Get the page heading text.
   */
  async getHeading() {
    const el = await this.driver.findElement(this.headingLocator);
    return await el.getText();
  }

  /**
   * Click the logout button.
   */
  async logout() {
    const btn = await this.driver.findElement(this.logoutBtnLocator);
    await btn.click();
    return this;
  }

  /**
   * Check if the logout button is visible (confirming logged-in state).
   */
  async isLoggedIn() {
    try {
      const btn = await this.driver.findElement(this.logoutBtnLocator);
      return await btn.isDisplayed();
    } catch {
      return false;
    }
  }

  /**
   * Get all navigation link texts.
   * @returns {Promise<string[]>}
   */
  async getNavLinks() {
    const links = await this.driver.findElements(this.navLinksLocator);
    const texts = [];
    for (const link of links) {
      texts.push(await link.getText());
    }
    return texts;
  }

  /**
   * Get success flash message.
   */
  async getSuccessMessage() {
    const el = await this.waitForElement(this.flashSuccessLocator);
    return await el.getText();
  }

  /**
   * Take a screenshot of the dashboard.
   */
  async captureScreenshot() {
    return await this.driver.takeScreenshot();
  }
}

module.exports = DashboardPage;
