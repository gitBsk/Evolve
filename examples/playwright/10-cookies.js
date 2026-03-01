const { test, expect } = require('@playwright/test');

test('migrated: 10-cookies.js', async ({ page }) => {
  try {
    await page.goto('https://the-internet.herokuapp.com');

    // Add a cookie
    await context.addCookies([
      {
        name: 'session_token',
        value: 'abc123',
        url: page.url(),
      },
    ]);
    await context.addCookies([
      {
        name: 'user_id',
        value: '42',
        path: '/',
        url: page.url(),
      },
    ]);
    await context.addCookies([
      {
        name: 'preferences',
        value: 'dark_mode=true',
        domain: 'the-internet.herokuapp.com',
        path: '/',
        secure: false,
        url: page.url(),
      },
    ]);

    // Get all cookies
    const cookies = await context.cookies();
    console.log(`Found ${cookies.length} cookies`);
    cookies.forEach((c) => console.log(` - ${c.name} = ${c.value}`));

    // Get a specific cookie by name
    const sessionCookie = await (
      await context.cookies()
    ).find((c) => c.name === 'session_token');
    console.log('Session token:', sessionCookie?.value);

    // Reload page to apply cookies
    await page.reload();

    // Delete a specific cookie
    await context.clearCookies();

    // Delete all cookies
    await context.clearCookies();

    // Verify cleared
    const cookiesAfter = await context.cookies();
    console.log(`Cookies after clear: ${cookiesAfter.length}`);
  } finally {
  }
});
