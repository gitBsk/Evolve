const { test, expect } = require('@playwright/test');
const BasePage = require('./BasePage');

class DashboardPage extends BasePage {
  constructor(page) {
    super(page, 'https://the-internet.herokuapp.com');

    this.logoutBtnLocator = '.button.secondary';
    this.headingLocator = 'h2';
    this.navLinksLocator = '#content ul li a';
    this.flashSuccessLocator = '.flash.success';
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
    const el = await this.page.locator(this.headingLocator);
    return await el.textContent();
  }

  /**
   * Click the logout button.
   */
  async logout() {
    const btn = await this.page.locator(this.logoutBtnLocator);
    await btn.click();
    return this;
  }

  /**
   * Check if the logout button is visible (confirming logged-in state).
   */
  async isLoggedIn() {
    try {
      const btn = await this.page.locator(this.logoutBtnLocator);
      return await btn.isVisible();
    } catch {
      return false;
    }
  }

  /**
   * Get all navigation link texts.
   * @returns {Promise<string[]>}
   */
  async getNavLinks() {
    const links = await this.page.locator(this.navLinksLocator).all();
    const texts = [];
    for (const link of links) {
      texts.push(await link.textContent());
    }
    return texts;
  }

  /**
   * Get success flash message.
   */
  async getSuccessMessage() {
    const el = await this.waitForElement(this.flashSuccessLocator);
    return await el.textContent();
  }

  /**
   * Take a screenshot of the dashboard.
   */
  async captureScreenshot() {
    return await this.page.screenshot();
  }
}

module.exports = DashboardPage;
