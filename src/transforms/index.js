/**
 * Transform pipeline — order matters.
 *
 * Structural transforms run first (they reshape the code),
 * then semantic transforms (API mappings),
 * then cleanup/import transforms last.
 */
const transforms = [
  require('./01-test-structure'),    // describe/it/before/after → test.describe/test/…
  require('./02-page-objects'),      // class POM: this.driver → this.page
  require('./03-locators'),          // By.* → page.locator / getByText / etc.
  require('./04-navigation'),        // driver.get/navigate → page.goto/goBack/…
  require('./05-element-actions'),   // sendKeys/getText/isDisplayed/… → Playwright API
  require('./06-keyboard'),          // Actions API keyboard → page.keyboard.*
  require('./07-mouse-actions'),     // Actions API mouse → hover/click/dragTo/…
  require('./08-waits'),             // driver.wait(until.*) → waitForSelector/waitForURL/…
  require('./09-assertions'),        // assert.* → expect(…).toHaveText/toBeVisible/…
  require('./10-select'),            // Select.selectByVisibleText → selectOption
  require('./11-windows-frames'),    // switchTo/getWindowHandles → frameLocator/context.pages
  require('./12-screenshots'),       // takeScreenshot → screenshot()
  require('./13-cookies'),           // manage().addCookie → context.addCookies
  require('./14-js-execution'),      // executeScript → page.evaluate
  require('./15-driver-cleanup'),    // Remove Builder setup, driver.quit
  require('./16-imports'),           // Remove selenium imports, add @playwright/test
];

module.exports = { transforms };
