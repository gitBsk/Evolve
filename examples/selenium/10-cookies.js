/**
 * Example 10: Cookie Management
 * Demonstrates Selenium cookie operations.
 */

const { Builder, By } = require('selenium-webdriver');

async function test() {
  let driver = await new Builder().forBrowser('chrome').build();

  try {
    await driver.get('https://the-internet.herokuapp.com');

    // Add a cookie
    await driver.manage().addCookie({ name: 'session_token', value: 'abc123' });
    await driver.manage().addCookie({ name: 'user_id', value: '42', path: '/' });
    await driver.manage().addCookie({
      name: 'preferences',
      value: 'dark_mode=true',
      domain: 'the-internet.herokuapp.com',
      path: '/',
      secure: false,
    });

    // Get all cookies
    const cookies = await driver.manage().getCookies();
    console.log(`Found ${cookies.length} cookies`);
    cookies.forEach((c) => console.log(` - ${c.name} = ${c.value}`));

    // Get a specific cookie by name
    const sessionCookie = await driver.manage().getCookieNamed('session_token');
    console.log('Session token:', sessionCookie?.value);

    // Reload page to apply cookies
    await driver.navigate().refresh();

    // Delete a specific cookie
    await driver.manage().deleteCookie('session_token');

    // Delete all cookies
    await driver.manage().deleteAllCookies();

    // Verify cleared
    const cookiesAfter = await driver.manage().getCookies();
    console.log(`Cookies after clear: ${cookiesAfter.length}`);

  } finally {
    await driver.quit();
  }
}

test();
