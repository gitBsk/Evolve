const { test, expect } = require('@playwright/test');

test('migrated: 01-basic-test.js', async ({ page }) => {
  try {
    await page.goto('https://example.com');

    const heading = page.locator('h1');
    const text = await heading.textContent();
    console.log('Page heading:', text);

    const link = page.getByText('More information...', {
      exact: true,
    });
    await link.click();

    await page.goBack();

    const title = await page.title();
    console.log('Page title:', title);

    const url = page.url();
    console.log('Current URL:', url);
  } finally {
  }
});
