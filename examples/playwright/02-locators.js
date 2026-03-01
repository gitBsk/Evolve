const { test, expect } = require('@playwright/test');

test('migrated: 02-locators.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com');

    // By.id
    const searchById = page.locator('#username');

    // By.css / By.cssSelector
    const searchByCss = page.locator('.login-form input');

    // By.xpath
    const searchByXpath = page.locator('xpath=//input[@name="username"]');

    // By.name
    const searchByName = page.locator('[name="username"]');

    // By.className
    const searchByClass = page.locator('.radius');

    // By.tagName
    const firstButton = page.locator('button');

    // By.linkText
    const exactLink = page.getByText('Forgot Password?', {
      exact: true,
    });

    // By.partialLinkText
    const partialLink = page.getByText('Forgot');

    // findElements (returns array)
    const allInputs = await page.locator('input').all();
    console.log(`Found ${allInputs.length} input elements`);

    // Nested findElement (scoped search)
    const form = page.locator('#login');
    const submitBtn = form.locator('[type="submit"]');

    await submitBtn.click();
  } finally {
  }
});
