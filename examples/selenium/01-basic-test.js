/**
 * Example 01: Basic Selenium Test
 * Demonstrates the simplest navigation + locator + action pattern.
 */

const { Builder, By, Key, until } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://example.com');

    const heading = await driver.findElement(By.css('h1'));
    const text = await heading.getText();
    console.log('Page heading:', text);

    const link = await driver.findElement(By.linkText('More information...'));
    await link.click();

    await driver.navigate().back();

    const title = await driver.getTitle();
    console.log('Page title:', title);

    const url = await driver.getCurrentUrl();
    console.log('Current URL:', url);
  } finally {
    await driver.quit();
  }
}

test();
