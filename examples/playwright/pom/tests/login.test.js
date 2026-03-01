const { test, expect } = require('@playwright/test');
const assert = require('assert');
const LoginPage = require('../pages/LoginPage');
const DashboardPage = require('../pages/DashboardPage');

const VALID_USER = 'tomsmith';
const VALID_PASS = 'SuperSecretPassword!';
const INVALID_USER = 'wronguser';
const INVALID_PASS = 'wrongpass';

test.describe('Login Feature', () => {
  this.timeout(30000);

  let driver;
  let loginPage;
  let dashboardPage;

  test.beforeAll(async () => {
    loginPage = new LoginPage(page);
    dashboardPage = new DashboardPage(page);
  });

  test.afterAll(async () => {});

  test.beforeEach(async function ({ page }) {
    await loginPage.goto();
  });

  test.describe('Successful login', () => {
    test('should log in with valid credentials', async function ({ page }) {
      await loginPage.login(VALID_USER, VALID_PASS);

      const message = await dashboardPage.getSuccessMessage();
      assert.include(message, 'You logged into a secure area!');
      assert.isTrue(await dashboardPage.isLoggedIn());
    });

    test('should display the dashboard heading after login', async function ({
      page,
    }) {
      await loginPage.login(VALID_USER, VALID_PASS);

      const heading = await dashboardPage.getHeading();
      assert.equal(heading, 'Secure Area');
    });

    test('should navigate to the secure area URL after login', async function ({
      page,
    }) {
      await loginPage.login(VALID_USER, VALID_PASS);

      const url = await dashboardPage.getCurrentUrl();
      assert.include(url, '/secure');
    });
  });

  test.describe('Failed login', () => {
    test('should show error with invalid username', async function ({ page }) {
      await loginPage.login(INVALID_USER, VALID_PASS);

      const hasError = await loginPage.hasError();
      assert.isTrue(hasError);

      const message = await loginPage.getFlashMessage();
      assert.include(message, 'Your username is invalid');
    });

    test('should show error with invalid password', async function ({ page }) {
      await loginPage.login(VALID_USER, INVALID_PASS);

      const message = await loginPage.getFlashMessage();
      assert.include(message, 'Your password is invalid');
    });

    test('should remain on login page after failed login', async function ({
      page,
    }) {
      await loginPage.login(INVALID_USER, INVALID_PASS);

      const url = await loginPage.getCurrentUrl();
      assert.include(url, '/login');
    });
  });

  test.describe('Login form UI', () => {
    test('should have an enabled login button', async function ({ page }) {
      const isEnabled = await loginPage.isLoginButtonEnabled();
      assert.isTrue(isEnabled);
    });

    test('should show correct button text', async function ({ page }) {
      const btnText = await loginPage.getLoginButtonText();
      assert.equal(btnText, 'Login');
    });

    test('should have the correct page title', async function ({ page }) {
      const title = await loginPage.getTitle();
      assert.equal(title, 'The Internet');
    });
  });

  test.describe('Logout flow', () => {
    test('should log out successfully', async function ({ page }) {
      await loginPage.login(VALID_USER, VALID_PASS);
      await dashboardPage.logout();

      const url = await loginPage.getCurrentUrl();
      assert.include(url, '/login');
    });

    test('should show logout confirmation message', async function ({ page }) {
      await loginPage.login(VALID_USER, VALID_PASS);
      await dashboardPage.logout();

      const message = await loginPage.getFlashMessage();
      assert.include(message, 'You logged out');
    });
  });
});
