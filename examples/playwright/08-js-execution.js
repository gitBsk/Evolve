const { test, expect } = require('@playwright/test');

test('migrated: 08-js-execution.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com');

    const link = page.locator('a');

    // Trigger click via JS (bypass overlay)
    await link.click();

    await page.goBack();

    // Scroll element into view
    await link.scrollIntoViewIfNeeded();

    // Scroll to top
    await page.evaluate('window.scrollTo(0, 0)');

    // Scroll to bottom
    await page.evaluate('window.scrollTo(0, document.body.scrollHeight)');

    // Get inner HTML
    const html = await link.innerHTML();
    console.log('Inner HTML:', html);

    // Get input value
    const input = page.locator('input');
    const value = await input.inputValue();
    console.log('Input value:', value);

    // Get document title via JS
    const title = await page.title();
    console.log('Title via JS:', title);

    // Set attribute
    await page.evaluate(
      'arguments[0].setAttribute("data-test", "converted")',
      link,
    );

    // Focus element
    await input.focus();

    // Return a complex object
    const metrics = await page.evaluate(`
      return {
        width: window.innerWidth,
        height: window.innerHeight,
        scrollY: window.scrollY
      }
    `);
    console.log('Window metrics:', metrics);

    // executeAsyncScript — resolves when callback is called
    const result = await page.evaluate(`
      const callback = arguments[arguments.length - 1];
      setTimeout(() => callback('async result'), 100);
    `);
    console.log('Async result:', result);
  } finally {
  }
});
