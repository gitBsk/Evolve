/**
 * Login Test Suite — Selenium POM Pattern
 *
 * Uses Mocha describe/it blocks with Page Object Model.
 * This is the most common enterprise pattern for Selenium test suites.
 */

const { Builder } = require('selenium-webdriver');
const assert = require('assert');
const LoginPage = require('../pages/LoginPage');
const DashboardPage = require('../pages/DashboardPage');

const VALID_USER = 'tomsmith';
const VALID_PASS = 'SuperSecretPassword!';
const INVALID_USER = 'wronguser';
const INVALID_PASS = 'wrongpass';

describe('Login Feature', function () {
  this.timeout(30000);

  let driver;
  let loginPage;
  let dashboardPage;

  before(async function () {
    driver = await new Builder().forBrowser('chrome').build();
    loginPage = new LoginPage(driver);
    dashboardPage = new DashboardPage(driver);
  });

  after(async function () {
    await driver.quit();
  });

  beforeEach(async function () {
    await loginPage.goto();
  });

  describe('Successful login', function () {
    it('should log in with valid credentials', async function () {
      await loginPage.login(VALID_USER, VALID_PASS);

      const message = await dashboardPage.getSuccessMessage();
      assert.include(message, 'You logged into a secure area!');
      assert.isTrue(await dashboardPage.isLoggedIn());
    });

    it('should display the dashboard heading after login', async function () {
      await loginPage.login(VALID_USER, VALID_PASS);

      const heading = await dashboardPage.getHeading();
      assert.equal(heading, 'Secure Area');
    });

    it('should navigate to the secure area URL after login', async function () {
      await loginPage.login(VALID_USER, VALID_PASS);

      const url = await dashboardPage.getCurrentUrl();
      assert.include(url, '/secure');
    });
  });

  describe('Failed login', function () {
    it('should show error with invalid username', async function () {
      await loginPage.login(INVALID_USER, VALID_PASS);

      const hasError = await loginPage.hasError();
      assert.isTrue(hasError);

      const message = await loginPage.getFlashMessage();
      assert.include(message, 'Your username is invalid');
    });

    it('should show error with invalid password', async function () {
      await loginPage.login(VALID_USER, INVALID_PASS);

      const message = await loginPage.getFlashMessage();
      assert.include(message, 'Your password is invalid');
    });

    it('should remain on login page after failed login', async function () {
      await loginPage.login(INVALID_USER, INVALID_PASS);

      const url = await loginPage.getCurrentUrl();
      assert.include(url, '/login');
    });
  });

  describe('Login form UI', function () {
    it('should have an enabled login button', async function () {
      const isEnabled = await loginPage.isLoginButtonEnabled();
      assert.isTrue(isEnabled);
    });

    it('should show correct button text', async function () {
      const btnText = await loginPage.getLoginButtonText();
      assert.equal(btnText, 'Login');
    });

    it('should have the correct page title', async function () {
      const title = await loginPage.getTitle();
      assert.equal(title, 'The Internet');
    });
  });

  describe('Logout flow', function () {
    it('should log out successfully', async function () {
      await loginPage.login(VALID_USER, VALID_PASS);
      await dashboardPage.logout();

      const url = await loginPage.getCurrentUrl();
      assert.include(url, '/login');
    });

    it('should show logout confirmation message', async function () {
      await loginPage.login(VALID_USER, VALID_PASS);
      await dashboardPage.logout();

      const message = await loginPage.getFlashMessage();
      assert.include(message, 'You logged out');
    });
  });
});
