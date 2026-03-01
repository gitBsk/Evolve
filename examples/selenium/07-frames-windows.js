/**
 * Example 07: Frames, Windows, and Alerts
 * Demonstrates switchTo() patterns for frames, multiple windows, and dialogs.
 */

const { Builder, By } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    // ── Frames ──────────────────────────────────────────────────────────
    await driver.get('https://the-internet.herokuapp.com/iframe');

    // Switch to frame by CSS selector (element)
    const iframeEl = await driver.findElement(By.css('#mce_0_ifr'));
    await driver.switchTo().frame(iframeEl);

    // Interact inside frame
    const body = await driver.findElement(By.css('body'));
    await body.sendKeys('Hello from iframe!');

    // Return to main document
    await driver.switchTo().defaultContent();

    // Switch by index
    await driver.switchTo().frame(0);
    await driver.switchTo().parentFrame();

    // ── Alerts / Dialogs ────────────────────────────────────────────────
    await driver.get('https://the-internet.herokuapp.com/javascript_alerts');

    // Alert: accept
    await driver.findElement(By.css('[onclick="jsAlert()"]')).click();
    await driver.switchTo().alert().accept();

    // Confirm: dismiss
    await driver.findElement(By.css('[onclick="jsConfirm()"]')).click();
    await driver.switchTo().alert().dismiss();

    // Prompt: get text + send input
    await driver.findElement(By.css('[onclick="jsPrompt()"]')).click();
    const alert = await driver.switchTo().alert();
    console.log('Alert text:', await alert.getText());
    await alert.sendKeys('test input');
    await alert.accept();

    // ── Multiple Windows / Tabs ─────────────────────────────────────────
    await driver.get('https://the-internet.herokuapp.com/windows');

    const originalHandle = await driver.getWindowHandle();
    const allHandlesBefore = await driver.getWindowHandles();

    await driver.findElement(By.linkText('Click Here')).click();

    const allHandlesAfter = await driver.getWindowHandles();
    const newHandle = allHandlesAfter.find((h) => !allHandlesBefore.includes(h));

    // Switch to new window
    await driver.switchTo().window(newHandle);

    const newPageTitle = await driver.getTitle();
    console.log('New window title:', newPageTitle);

    // Close new window and switch back
    await driver.close();
    await driver.switchTo().window(originalHandle);

    // Resize window
    await driver.manage().window().setSize(1280, 720);

    // Maximize
    await driver.manage().window().maximize();

    // Take full page screenshot
    const screenshot = await driver.takeScreenshot();
    console.log('Screenshot taken (base64 length):', screenshot.length);

  } finally {
    await driver.quit();
  }
}

test();
