/**
 * Example 06: Selenium Select / Dropdown Interactions
 * Demonstrates the Select class for native <select> elements.
 */

const { Builder, By } = require('selenium-webdriver');
const { Select } = require('selenium-webdriver/lib/select');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com/dropdown');

    const dropdownEl = await driver.findElement(By.id('dropdown'));

    // ── Using Select class ──────────────────────────────────────────────

    // Select by visible text
    const sel1 = new Select(dropdownEl);
    await sel1.selectByVisibleText('Option 1');

    // Select by value attribute
    const sel2 = new Select(dropdownEl);
    await sel2.selectByValue('2');

    // Select by index (0-based)
    const sel3 = new Select(dropdownEl);
    await sel3.selectByIndex(1);

    // Inline: new Select(el).method() — no temp variable
    await new Select(dropdownEl).selectByVisibleText('Option 2');

    // Get all options
    const sel4 = new Select(dropdownEl);
    const options = await sel4.getOptions();
    console.log(`Dropdown has ${options.length} options`);
    for (const opt of options) {
      console.log('Option text:', await opt.getText());
    }

    // Get the first selected option
    const sel5 = new Select(dropdownEl);
    const firstSelected = await sel5.getFirstSelectedOption();
    console.log('First selected:', await firstSelected.getText());

    // For multi-select: get all selected options
    const multiEl = await driver.findElement(By.css('select[multiple]'));
    const sel6 = new Select(multiEl);
    const allSelected = await sel6.getAllSelectedOptions();
    console.log(`Multi-select: ${allSelected.length} selected`);

    // Deselect all (multi-select)
    const sel7 = new Select(multiEl);
    await sel7.deselectAll();

    // Check if multiple selection is allowed
    const sel8 = new Select(multiEl);
    const isMultiple = await sel8.isMultiple();
    console.log('Is multi-select:', isMultiple);

  } finally {
    await driver.quit();
  }
}

test();
