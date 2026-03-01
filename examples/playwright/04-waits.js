const { test, expect } = require('@playwright/test');

const TIMEOUT = 10000;

test('migrated: 04-waits.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com/dynamic_loading/1');

    // Wait for element to be located in DOM
    const startBtn = await page.waitForSelector('#start button', {
      timeout: TIMEOUT,
    });
    await startBtn.click();

    // Wait for element to be visible
    const loadingBar = page.locator('#loading');
    await loadingBar.waitFor({
      state: 'visible',
      timeout: TIMEOUT,
    });

    // Wait for element to become invisible
    await loadingBar.waitFor({
      state: 'hidden',
      timeout: TIMEOUT,
    });

    // Wait for element to be enabled/clickable
    const finishEl = await page.waitForSelector('#finish', {
      timeout: TIMEOUT,
    });
    await finishEl.waitFor({
      state: 'visible',
      timeout: TIMEOUT,
    });

    // Wait for URL to contain a substring
    await page.waitForURL('**dynamic_loading**', {
      timeout: TIMEOUT,
    });

    // Wait for URL to match exactly
    await page.waitForURL(
      'https://the-internet.herokuapp.com/dynamic_loading/1',
      {
        timeout: TIMEOUT,
      },
    );

    // Wait for page title
    await page.waitForFunction((t) => document.title === t, 'The Internet', {
      timeout: TIMEOUT,
    });

    // Wait for title to contain
    await page.waitForFunction((t) => document.title.includes(t), 'Internet', {
      timeout: TIMEOUT,
    });

    // Plain sleep (avoid in production — use explicit waits)
    await page.waitForTimeout(1000);

    // Wait for element staleness (detached from DOM)
    const oldEl = page.locator('#finish h4');
    await oldEl.waitFor({
      state: 'detached',
      timeout: TIMEOUT,
    });

    // Wait for element to be clickable
    const btn = page.locator('button');
    await btn.waitFor({
      state: 'visible',
      timeout: TIMEOUT,
    });

    // Alert present
    // await driver.wait(until.alertIsPresent(), TIMEOUT);
  } finally {
  }
});
