/**
 * Example 08: JavaScript Execution
 * Demonstrates driver.executeScript() and driver.executeAsyncScript() patterns.
 */

const { Builder, By } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com');

    const link = await driver.findElement(By.css('a'));

    // Trigger click via JS (bypass overlay)
    await driver.executeScript('arguments[0].click()', link);

    await driver.navigate().back();

    // Scroll element into view
    await driver.executeScript('arguments[0].scrollIntoView()', link);

    // Scroll to top
    await driver.executeScript('window.scrollTo(0, 0)');

    // Scroll to bottom
    await driver.executeScript('window.scrollTo(0, document.body.scrollHeight)');

    // Get inner HTML
    const html = await driver.executeScript('return arguments[0].innerHTML', link);
    console.log('Inner HTML:', html);

    // Get input value
    const input = await driver.findElement(By.css('input'));
    const value = await driver.executeScript('return arguments[0].value', input);
    console.log('Input value:', value);

    // Get document title via JS
    const title = await driver.executeScript('return document.title');
    console.log('Title via JS:', title);

    // Set attribute
    await driver.executeScript('arguments[0].setAttribute("data-test", "converted")', link);

    // Focus element
    await driver.executeScript('arguments[0].focus()', input);

    // Return a complex object
    const metrics = await driver.executeScript(`
      return {
        width: window.innerWidth,
        height: window.innerHeight,
        scrollY: window.scrollY
      }
    `);
    console.log('Window metrics:', metrics);

    // executeAsyncScript — resolves when callback is called
    const result = await driver.executeAsyncScript(`
      const callback = arguments[arguments.length - 1];
      setTimeout(() => callback('async result'), 100);
    `);
    console.log('Async result:', result);

  } finally {
    await driver.quit();
  }
}

test();
