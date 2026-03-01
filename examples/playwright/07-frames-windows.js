const { test, expect } = require('@playwright/test');

test('migrated: 07-frames-windows.js', async ({ page }) => {
  try {
    // ── Frames ──────────────────────────────────────────────────────────
    await page.goto('https://the-internet.herokuapp.com/iframe');

    // Switch to frame by CSS selector (element)
    const iframeEl = page.locator('#mce_0_ifr');
    frameLocator = page.frameLocator('iframe');

    // Interact inside frame
    const body = page.locator('body');
    await body.fill('Hello from iframe!');

    // Switch by index
    frameLocator = page.frameLocator('iframe').nth(0);

    // ── Alerts / Dialogs ────────────────────────────────────────────────
    await page.goto('https://the-internet.herokuapp.com/javascript_alerts');

    // Alert: accept
    await page.locator('[onclick="jsAlert()"]').click();
    page.on('dialog', async (dialog) => dialog.accept());

    // Confirm: dismiss
    await page.locator('[onclick="jsConfirm()"]').click();
    page.on('dialog', async (dialog) => dialog.dismiss());

    // Prompt: get text + send input
    await page.locator('[onclick="jsPrompt()"]').click();
    const alert = await driver.switchTo().alert();
    console.log('Alert text:', await alert.textContent());
    await alert.fill('test input');
    await alert.accept();

    // ── Multiple Windows / Tabs ─────────────────────────────────────────
    await page.goto('https://the-internet.herokuapp.com/windows');

    const originalHandle = await page;
    const allHandlesBefore = await context.pages();

    await page
      .getByText('Click Here', {
        exact: true,
      })
      .click();

    const allHandlesAfter = await context.pages();
    const newHandle = allHandlesAfter.find(
      (h) => !allHandlesBefore.includes(h),
    );

    // Switch to new window
    await driver.switchTo().window(newHandle);

    const newPageTitle = await page.title();
    console.log('New window title:', newPageTitle);

    // Close new window and switch back
    await page.close();
    await driver.switchTo().window(originalHandle);

    // Resize window
    await page.setViewportSize({
      width: 1280,
      height: 720,
    });

    // Maximize
    await page.setViewportSize({
      width: 1920,
      height: 1080,
    });

    // Take full page screenshot
    const screenshot = await page.screenshot();
    console.log('Screenshot taken (base64 length):', screenshot.length);
  } finally {
  }
});
