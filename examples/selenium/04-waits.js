/**
 * Example 04: Selenium Wait Patterns
 * Demonstrates explicit waits using driver.wait() and until.*.
 */

const { Builder, By, until } = require('selenium-webdriver');

const TIMEOUT = 10000;

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  // Implicit wait (applies globally)
  await driver.manage().setTimeouts({ implicit: 5000 });

  try {
    await driver.get('https://the-internet.herokuapp.com/dynamic_loading/1');

    // Wait for element to be located in DOM
    const startBtn = await driver.wait(
      until.elementLocated(By.css('#start button')),
      TIMEOUT
    );
    await startBtn.click();

    // Wait for element to be visible
    const loadingBar = await driver.findElement(By.css('#loading'));
    await driver.wait(until.elementIsVisible(loadingBar), TIMEOUT);

    // Wait for element to become invisible
    await driver.wait(until.elementIsNotVisible(loadingBar), TIMEOUT);

    // Wait for element to be enabled/clickable
    const finishEl = await driver.wait(
      until.elementLocated(By.css('#finish')),
      TIMEOUT
    );
    await driver.wait(until.elementIsEnabled(finishEl), TIMEOUT);

    // Wait for URL to contain a substring
    await driver.wait(until.urlContains('dynamic_loading'), TIMEOUT);

    // Wait for URL to match exactly
    await driver.wait(
      until.urlIs('https://the-internet.herokuapp.com/dynamic_loading/1'),
      TIMEOUT
    );

    // Wait for page title
    await driver.wait(until.titleIs('The Internet'), TIMEOUT);

    // Wait for title to contain
    await driver.wait(until.titleContains('Internet'), TIMEOUT);

    // Plain sleep (avoid in production — use explicit waits)
    await driver.sleep(1000);

    // Wait for element staleness (detached from DOM)
    const oldEl = await driver.findElement(By.css('#finish h4'));
    await driver.wait(until.stalenessOf(oldEl), TIMEOUT);

    // Wait for element to be clickable
    const btn = await driver.findElement(By.css('button'));
    await driver.wait(until.elementToBeClickable(btn), TIMEOUT);

    // Alert present
    // await driver.wait(until.alertIsPresent(), TIMEOUT);

  } finally {
    await driver.quit();
  }
}

test();
