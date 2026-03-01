/**
 * Example 02: All Selenium Locator Strategies
 * Demonstrates every By.* locator that can be converted.
 */

const { Builder, By } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com');

    // By.id
    const searchById = await driver.findElement(By.id('username'));

    // By.css / By.cssSelector
    const searchByCss = await driver.findElement(By.css('.login-form input'));

    // By.xpath
    const searchByXpath = await driver.findElement(By.xpath('//input[@name="username"]'));

    // By.name
    const searchByName = await driver.findElement(By.name('username'));

    // By.className
    const searchByClass = await driver.findElement(By.className('radius'));

    // By.tagName
    const firstButton = await driver.findElement(By.tagName('button'));

    // By.linkText
    const exactLink = await driver.findElement(By.linkText('Forgot Password?'));

    // By.partialLinkText
    const partialLink = await driver.findElement(By.partialLinkText('Forgot'));

    // findElements (returns array)
    const allInputs = await driver.findElements(By.css('input'));
    console.log(`Found ${allInputs.length} input elements`);

    // Nested findElement (scoped search)
    const form = await driver.findElement(By.css('#login'));
    const submitBtn = await form.findElement(By.css('[type="submit"]'));

    await submitBtn.click();
  } finally {
    await driver.quit();
  }
}

test();
