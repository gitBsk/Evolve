/**
 * Example 05: Assertions in Selenium
 * Demonstrates assert module and common assertion patterns.
 */

const { Builder, By } = require('selenium-webdriver');
const assert = require('assert');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com/login');

    const loginBtn = await driver.findElement(By.css('[type="submit"]'));
    await loginBtn.click();

    const flashEl = await driver.findElement(By.css('#flash'));

    // Text assertions
    const text = await flashEl.getText();
    assert.include(text, 'Your username is invalid');

    // Equality assertions
    assert.equal(await flashEl.getText(), 'Your username is invalid!');
    assert.strictEqual(await driver.getTitle(), 'The Internet');

    // URL assertions
    assert.strictEqual(await driver.getCurrentUrl(), 'https://the-internet.herokuapp.com/login');

    // Boolean assertions
    assert.isTrue(await flashEl.isDisplayed());
    assert.isFalse(await loginBtn.isSelected());

    // Enabled state
    assert.isTrue(await loginBtn.isEnabled());

    // Attribute assertion
    const type = await loginBtn.getAttribute('type');
    assert.equal(type, 'submit');

    // Not equal
    assert.notEqual(await driver.getTitle(), 'Wrong Title');

    // ok (truthy)
    assert.ok(await flashEl.isDisplayed());

  } finally {
    await driver.quit();
  }
}

test();
