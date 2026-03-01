/**
 * Example 09: Keyboard and Mouse Actions (Selenium Actions API)
 * Demonstrates advanced interactions using the Actions builder.
 */

const { Builder, By, Key, Actions } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com/key_presses');

    const input = await driver.findElement(By.css('#target'));

    // Simple key press via sendKeys
    await input.sendKeys(Key.ENTER);
    await input.sendKeys(Key.TAB);
    await input.sendKeys(Key.ESCAPE);
    await input.sendKeys(Key.BACK_SPACE);
    await input.sendKeys(Key.DELETE);
    await input.sendKeys(Key.ARROW_DOWN);
    await input.sendKeys(Key.ARROW_UP);
    await input.sendKeys(Key.HOME);
    await input.sendKeys(Key.END);
    await input.sendKeys(Key.PAGE_DOWN);
    await input.sendKeys(Key.PAGE_UP);

    // Key chord: Ctrl+A (select all)
    await input.sendKeys(Key.chord(Key.CONTROL, 'a'));

    // Key chord: Ctrl+C (copy)
    await input.sendKeys(Key.chord(Key.CONTROL, 'c'));

    // Actions API: keyboard
    await new Actions(driver).sendKeys(Key.ESCAPE).perform();
    await new Actions(driver).keyDown(Key.SHIFT).sendKeys('hello').keyUp(Key.SHIFT).perform();

    // Actions API: mouse
    await driver.get('https://the-internet.herokuapp.com/hovers');

    const avatar1 = await driver.findElement(By.css('.figure:nth-child(1) img'));
    const avatar2 = await driver.findElement(By.css('.figure:nth-child(2) img'));

    // Hover
    await new Actions(driver).moveToElement(avatar1).perform();

    // Click via Actions
    await new Actions(driver).click(avatar1).perform();

    // Double click
    await new Actions(driver).doubleClick(avatar1).perform();

    // Right click (context menu)
    await new Actions(driver).contextClick(avatar1).perform();

    // Drag and drop
    await driver.get('https://the-internet.herokuapp.com/drag_and_drop');
    const columnA = await driver.findElement(By.id('column-a'));
    const columnB = await driver.findElement(By.id('column-b'));
    await new Actions(driver).dragAndDrop(columnA, columnB).perform();

    // Hover then click (chained)
    await new Actions(driver).moveToElement(avatar2).click().perform();

    // Click and hold then release
    await new Actions(driver).clickAndHold(columnA).perform();
    await new Actions(driver).release(columnA).perform();

    // Pause between actions
    await new Actions(driver).moveToElement(avatar1).pause(500).click().perform();

  } finally {
    await driver.quit();
  }
}

test();
