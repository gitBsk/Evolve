const { test, expect } = require('@playwright/test');

test('migrated: 06-dropdowns.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com/dropdown');

    const dropdownEl = page.locator('#dropdown');

    await dropdownEl.selectOption({
      label: 'Option 1',
    });

    await dropdownEl.selectOption('2');

    await dropdownEl.selectOption({
      index: 1,
    });

    // Inline: new Select(el).method() — no temp variable
    await dropdownEl.selectOption({
      label: 'Option 2',
    });

    const options = await dropdownEl.locator('option').all();
    console.log(`Dropdown has ${options.length} options`);
    for (const opt of options) {
      console.log('Option text:', await opt.textContent());
    }

    const firstSelected = await dropdownEl.locator('option:checked').first();
    console.log('First selected:', await firstSelected.textContent());

    // For multi-select: get all selected options
    const multiEl = page.locator('select[multiple]');
    const allSelected = await multiEl.locator('option:checked').all();
    console.log(`Multi-select: ${allSelected.length} selected`);

    await multiEl.evaluate((el) => (el.selectedIndex = -1));

    const isMultiple = await multiEl.evaluate((el) => el.multiple);
    console.log('Is multi-select:', isMultiple);
  } finally {
  }
});
