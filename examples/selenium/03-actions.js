/**
 * Example 03: Element Actions
 * Demonstrates all common element interactions.
 */

const { Builder, By, Key } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com/login');

    // Typing into inputs
    const usernameInput = await driver.findElement(By.id('username'));
    await usernameInput.sendKeys('tomsmith');

    const passwordInput = await driver.findElement(By.id('password'));
    await passwordInput.sendKeys('SuperSecretPassword!');

    // Pressing keyboard keys
    await passwordInput.sendKeys(Key.ENTER);

    // Clear an input
    await usernameInput.clear();

    // Click
    const loginBtn = await driver.findElement(By.css('[type="submit"]'));
    await loginBtn.click();

    // Get text
    const flashMsg = await driver.findElement(By.css('#flash'));
    const message = await flashMsg.getText();
    console.log('Flash message:', message);

    // Get attribute
    const href = await driver.findElement(By.css('a')).getAttribute('href');
    console.log('Link href:', href);

    // Check visibility
    const isVisible = await flashMsg.isDisplayed();
    console.log('Is visible:', isVisible);

    // Check enabled/disabled
    const isEnabled = await loginBtn.isEnabled();
    console.log('Button enabled:', isEnabled);

    // Submit form
    const form = await driver.findElement(By.css('#login'));
    await form.submit();

    // Get tag name
    const tag = await loginBtn.getTagName();
    console.log('Tag name:', tag);

    // Get CSS value
    const color = await loginBtn.getCssValue('background-color');
    console.log('Button color:', color);

    // Get size / location
    const rect = await loginBtn.getRect();
    console.log('Button rect:', rect);

    // Scroll element into view
    const footer = await driver.findElement(By.css('footer'));
    await driver.executeScript('arguments[0].scrollIntoView()', footer);

    // Screenshot of element
    const screenshot = await loginBtn.takeScreenshot();

  } finally {
    await driver.quit();
  }
}

test();
