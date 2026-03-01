const { test, expect } = require('@playwright/test');

test('migrated: 09-keyboard-mouse.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com/key_presses');

    const input = page.locator('#target');

    // Simple key press via sendKeys
    await input.press('Enter');
    await input.press('Tab');
    await input.press('Escape');
    await input.press('Backspace');
    await input.press('Delete');
    await input.press('ArrowDown');
    await input.press('ArrowUp');
    await input.press('Home');
    await input.press('End');
    await input.press('PageDown');
    await input.press('PageUp');

    // Key chord: Ctrl+A (select all)
    await input.press('Control+a');

    // Key chord: Ctrl+C (copy)
    await input.press('Control+c');

    // Actions API: keyboard
    await new Actions(page).press('Escape').perform();
    await page.keyboard.down('Shift');
    await page.keyboard.up('Shift');

    // Actions API: mouse
    await page.goto('https://the-internet.herokuapp.com/hovers');

    const avatar1 = page.locator('.figure:nth-child(1) img');
    const avatar2 = page.locator('.figure:nth-child(2) img');

    await avatar1.hover();
    await avatar1.click();
    await avatar1.dblclick();

    await avatar1.click({
      button: 'right',
    });

    // Drag and drop
    await page.goto('https://the-internet.herokuapp.com/drag_and_drop');
    const columnA = page.locator('#column-a');
    const columnB = page.locator('#column-b');
    await columnA.dragTo(columnB);
    await avatar2.hover();
    await avatar2.click();
    await columnA.hover();
    await page.mouse.down();
    await page.mouse.up();
    await avatar1.hover();
    await page.waitForTimeout(500);
    await avatar1.click();
  } finally {
  }
});
