# 🧬 Evolve — Selenium → Playwright Converter

> **Production-ready, zero-AI, AST-based codemod** that converts Selenium WebDriver JavaScript test suites into Playwright tests — preserving your folder structure, design patterns, and test organization.

---

## ✨ Why This Tool?

Migrating a large Selenium test suite to Playwright manually is tedious and error-prone. This converter does the **heavy lifting automatically** using proper Abstract Syntax Tree (AST) transformations via [jscodeshift](https://github.com/facebook/jscodeshift), not fragile string replacement.

| Feature | Details |
|---|---|
| 🏗️ **Structural awareness** | Converts Mocha/Jasmine `describe`/`it`/`before`/`after` to Playwright `test.describe`/`test`/hooks |
| 🧩 **Page Object Model** | Detects class-based POMs, rewires constructor injection `driver → page`, keeps class hierarchy intact |
| 🗺️ **Full API surface** | 100+ Selenium → Playwright mapping rules across 16 transform modules |
| 📁 **Structure preserving** | Output mirrors your input folder structure exactly |
| ⚠️ **Smart warnings** | Flags patterns that need manual review — never silently wrong |
| 📊 **Migration report** | Self-contained HTML report (purple/white Apple-style) after every run |
| 🏆 **Test results reporter** | Custom Playwright HTML reporter in red & gold — drop it into any project |
| 🔍 **Dry-run mode** | Preview changes without writing a single file |
| 🎨 **Prettier formatting** | Output is auto-formatted to production standards |

---

## 🗺️ Architecture & Workflow

The diagram below shows exactly **where your files go in, how they're transformed, and where the output lands**.

```
┌─────────────────────────────────────────────────────────────────────┐
│                        YOUR SELENIUM TESTS                          │
│   ./input/  (or any directory you choose with --in)                 │
│                                                                     │
│   selenium-tests/                                                   │
│   ├── login.test.js          ← Mocha/Jasmine suites                 │
│   ├── pom/                                                          │
│   │   ├── BasePage.js        ← Selenium Page Object classes         │
│   │   └── LoginPage.js                                              │
│   └── features/                                                     │
│       └── checkout.test.js   ← Any nested folder structure          │
└─────────────────────┬───────────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     EVOLVE CLI  (Entry Point)                       │
│                                                                     │
│   npx evolve --in ./input --out ./output [--dry] [--verbose]       │
│                                                                     │
│   • Validates input / output directories                            │
│   • Reads CLI flags (dry-run, verbose, extensions)                  │
│   • Initialises the migration report                                │
└─────────────────────┬───────────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     FILE WALKER  (src/runner/fileWalker.js)         │
│                                                                     │
│   Recursively discovers every .js / .ts file under --in            │
│   preserving the exact folder hierarchy for output                  │
└─────────────────────┬───────────────────────────────────────────────┘
                      │  (one file at a time)
                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│             16-STAGE AST TRANSFORM PIPELINE                         │
│          (src/runner/applyTransforms.js  +  src/transforms/)        │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  PARSE  →  jscodeshift / babylon  →  Abstract Syntax Tree  │   │
│  └─────────────────────┬───────────────────────────────────────┘   │
│                         │                                           │
│   Stage 01  Test Structure    describe/it/before/after → pw hooks   │
│   Stage 02  Page Objects      class POM: driver param → page        │
│   Stage 03  Locators          By.* → page.locator / getByText       │
│   Stage 04  Navigation        driver.get → page.goto / goBack       │
│   Stage 05  Element Actions   sendKeys/getText → fill/textContent   │
│   Stage 06  Keyboard          Actions keyboard → page.keyboard.*    │
│   Stage 07  Mouse Actions     hover/dragAndDrop → el.hover/dragTo   │
│   Stage 08  Waits             driver.wait(until.*) → waitForSelector│
│   Stage 09  Assertions        assert.* → expect(…).toHaveText       │
│   Stage 10  Select            new Select(el).* → el.selectOption    │
│   Stage 11  Windows/Frames    switchTo → frameLocator/context.pages │
│   Stage 12  Screenshots       takeScreenshot → screenshot()         │
│   Stage 13  Cookies           manage().cookies → context.cookies    │
│   Stage 14  JS Execution      executeScript → page.evaluate         │
│   Stage 15  Driver Cleanup    Remove new Builder() / driver.quit()  │
│   Stage 16  Imports           Swap selenium → @playwright/test      │
│                         │                                           │
│  ┌─────────────────────▼───────────────────────────────────────┐   │
│  │  GENERATE  →  recast  →  Prettier format  →  output code   │   │
│  └─────────────────────────────────────────────────────────────┘   │
└─────────────────────┬───────────────────────────────────────────────┘
                      │
                      ▼
┌─────────────────────────────────────────────────────────────────────┐
│                   CONVERTED PLAYWRIGHT TESTS                        │
│   ./output/  (or any directory you choose with --out)               │
│                                                                     │
│   playwright-tests/                       ← mirrors input structure │
│   ├── login.test.js                       ← Playwright test blocks  │
│   ├── pom/                                                          │
│   │   ├── BasePage.js                     ← constructor(page) POM   │
│   │   └── LoginPage.js                                              │
│   └── features/                                                     │
│       └── checkout.test.js                                          │
│                                                                     │
│   evolve-report.html                      ← self-contained HTML report│
└─────────────────────────────────────────────────────────────────────┘
```

### Key Design Principles

| Principle | How Evolve applies it |
|---|---|
| **AST-first** | Uses jscodeshift to parse and rewrite code — never fragile string replace |
| **Pipeline isolation** | Each of the 16 stages catches its own errors; one bad pattern never kills the whole file |
| **Warn, never drop** | Unconvertible patterns emit a warning and are left in place for manual review |
| **Structure mirroring** | Output folder hierarchy is identical to input — no reorganisation needed |
| **Dry-run safe** | `--dry` mode shows exactly what would change without touching disk |

---

## 📦 Installation

```bash
# Clone / copy the project
cd evolve

# Install dependencies
npm install

# Verify it works — after install the 'evolve' command is available
npx evolve --help
# or directly:
node src/cli.js --help
```

---

## 🚀 Quick Start

### Convert your Selenium tests

```bash
# Basic conversion
npm run convert
# → reads from ./input, writes to ./output

# With verbose warnings printed to terminal
npm run convert:verbose

# Dry run — see what would change, nothing written
npm run dry

# Convert the bundled examples
npm run convert:examples
```

### Custom paths via CLI

```bash
npx evolve --in ./my-selenium-tests --out ./playwright-tests
npx evolve --in ./tests --out ./pw-tests --ext js,ts --verbose
npx evolve --in ./tests --out ./pw-tests --dry
```

### CLI Options

| Flag | Alias | Default | Description |
|---|---|---|---|
| `--in` | `-i` | *(required)* | Input directory with Selenium tests |
| `--out` | `-o` | *(required)* | Output directory for Playwright tests |
| `--ext` | `-e` | `js,ts` | File extensions to process (comma-separated) |
| `--dry` | `-d` | `false` | Preview mode — no files written |
| `--verbose` | `-v` | `false` | Print per-transform warnings |
| `--no-report` | — | `false` | Skip writing the migration report |
| `--help` | `-h` | — | Show help |

---

## 🗂️ Project Structure

```
evolve/
├── src/
│   ├── cli.js                      # Entry point & CLI
│   ├── runner/
│   │   ├── fileWalker.js           # Glob file discovery
│   │   ├── applyTransforms.js      # Transform pipeline runner
│   │   └── report.js               # HTML report generator (purple/white theme)
│   ├── transforms/
│   │   ├── index.js                # Pipeline ordering
│   │   ├── 01-test-structure.js    # describe/it/before/after
│   │   ├── 02-page-objects.js      # Class POM: driver → page
│   │   ├── 03-locators.js          # By.* → page.locator/getByText
│   │   ├── 04-navigation.js        # driver.get/navigate.*
│   │   ├── 05-element-actions.js   # sendKeys/getText/isDisplayed
│   │   ├── 06-keyboard.js          # Actions API keyboard ops
│   │   ├── 07-mouse-actions.js     # hover/dragAndDrop/dblclick
│   │   ├── 08-waits.js             # driver.wait/until.*
│   │   ├── 09-assertions.js        # assert.* → expect(…)
│   │   ├── 10-select.js            # Select dropdown class
│   │   ├── 11-windows-frames.js    # switchTo/alerts/windows
│   │   ├── 12-screenshots.js       # takeScreenshot
│   │   ├── 13-cookies.js           # manage().cookies
│   │   ├── 14-js-execution.js      # executeScript
│   │   ├── 15-driver-cleanup.js    # Remove Builder/quit
│   │   └── 16-imports.js           # Swap imports
│   └── utils/
│       ├── ast-helpers.js          # Shared AST utilities
│       └── keys-map.js             # Selenium Key → Playwright key
├── examples/
│   └── selenium/                   # Sample Selenium tests to convert
│       ├── 01-basic-test.js
│       ├── 02-locators.js
│       ├── 03-actions.js
│       ├── 04-waits.js
│       ├── 05-assertions.js
│       ├── 06-dropdowns.js
│       ├── 07-frames-windows.js
│       ├── 08-js-execution.js
│       ├── 09-keyboard-mouse.js
│       ├── 10-cookies.js
│       ├── pom/
│       │   ├── pages/BasePage.js
│       │   ├── pages/LoginPage.js
│       │   ├── pages/DashboardPage.js
│       │   └── tests/login.test.js
│       └── mocha/
│           └── suite.test.js
├── input/                          # Drop your Selenium files here
│   └── hdfc/                       # Example: HDFC Bank POM test suite
│       ├── pages/
│       │   ├── BasePage.js         ← Selenium base class
│       │   └── HDFCHomePage.js     ← Full HDFC homepage POM
│       └── tests/
│           └── hdfc-home.test.js   ← 13 Mocha tests
├── output/                         # Converted Playwright files appear here
│   └── hdfc/                       # Example: converted HDFC output
│       ├── pages/
│       │   ├── BasePage.js         ← Playwright base class
│       │   └── HDFCHomePage.js     ← Converted POM (all 13 tests pass)
│       ├── tests/
│       │   └── hdfc-home.test.js   ← Playwright tests
│       ├── reporter/
│       │   └── html-reporter.js    ← Custom red/gold Playwright reporter
│       ├── test-results/
│       │   └── report.html         ← Generated test results report
│       ├── playwright.config.js    ← Config with custom reporter wired up
│       └── evolve-report.html      ← Evolve migration report
└── package.json
```

---

## 🔄 What Gets Converted

### 🗺️ Locators

| Selenium | Playwright |
|---|---|
| `driver.findElement(By.css(sel))` | `page.locator(sel)` |
| `driver.findElement(By.id('id'))` | `page.locator('#id')` |
| `driver.findElement(By.xpath(xp))` | `page.locator('xpath=…')` |
| `driver.findElement(By.name(n))` | `page.locator('[name="n"]')` |
| `driver.findElement(By.className(c))` | `page.locator('.c')` |
| `driver.findElement(By.tagName(t))` | `page.locator('t')` |
| `driver.findElement(By.linkText(t))` | `page.getByText(t, { exact: true })` |
| `driver.findElement(By.partialLinkText(t))` | `page.getByText(t)` |
| `driver.findElements(By.css(sel))` | `page.locator(sel).all()` |

### 🧭 Navigation

| Selenium | Playwright |
|---|---|
| `driver.get(url)` | `page.goto(url)` |
| `driver.navigate().to(url)` | `page.goto(url)` |
| `driver.navigate().back()` | `page.goBack()` |
| `driver.navigate().forward()` | `page.goForward()` |
| `driver.navigate().refresh()` | `page.reload()` |
| `driver.getCurrentUrl()` | `page.url()` |
| `driver.getTitle()` | `page.title()` |
| `driver.getPageSource()` | `page.content()` |
| `driver.manage().window().setSize(w,h)` | `page.setViewportSize({ width, height })` |
| `driver.manage().window().maximize()` | `page.setViewportSize({ width: 1920, height: 1080 })` |

### 🖱️ Element Actions

| Selenium | Playwright |
|---|---|
| `el.sendKeys('text')` | `el.fill('text')` |
| `el.sendKeys(Key.ENTER)` | `el.press('Enter')` |
| `el.sendKeys(Key.chord(Key.CTRL,'a'))` | `el.press('Control+a')` |
| `el.click()` | `el.click()` |
| `el.clear()` | `el.clear()` |
| `el.submit()` | `el.press('Enter')` |
| `el.getText()` | `el.textContent()` |
| `el.getAttribute(attr)` | `el.getAttribute(attr)` |
| `el.isDisplayed()` | `el.isVisible()` |
| `el.isEnabled()` | `el.isEnabled()` |
| `el.isSelected()` | `el.isChecked()` |
| `el.getTagName()` | `el.evaluate(el => el.tagName.toLowerCase())` |
| `el.getCssValue(prop)` | `el.evaluate((el,p) => getComputedStyle(el).getPropertyValue(p), prop)` |
| `el.getRect()` / `getSize()` / `getLocation()` | `el.boundingBox()` |
| `el.scrollIntoView()` | `el.scrollIntoViewIfNeeded()` |
| `el.takeScreenshot()` | `el.screenshot()` |

### ⏳ Waits

| Selenium | Playwright |
|---|---|
| `driver.wait(until.elementLocated(By.*), ms)` | `page.waitForSelector(sel, { timeout: ms })` |
| `driver.wait(until.elementIsVisible(el), ms)` | `el.waitFor({ state: 'visible', timeout: ms })` |
| `driver.wait(until.elementIsNotVisible(el), ms)` | `el.waitFor({ state: 'hidden', timeout: ms })` |
| `driver.wait(until.elementToBeClickable(el), ms)` | `el.waitFor({ state: 'visible', timeout: ms })` |
| `driver.wait(until.urlContains(str), ms)` | `page.waitForURL('**str**', { timeout })` |
| `driver.wait(until.urlIs(url), ms)` | `page.waitForURL(url, { timeout })` |
| `driver.wait(until.titleIs(t), ms)` | `page.waitForFunction(…)` |
| `driver.wait(until.alertIsPresent(), ms)` | `page.waitForEvent('dialog')` |
| `driver.wait(until.stalenessOf(el), ms)` | `el.waitFor({ state: 'detached', timeout })` |
| `driver.sleep(ms)` | `page.waitForTimeout(ms)` |
| `driver.manage().setTimeouts(…)` | *(removed — Playwright auto-waits)* |

### ✅ Assertions

| Selenium (assert) | Playwright |
|---|---|
| `assert.equal(await el.getText(), 'x')` | `await expect(el).toHaveText('x')` |
| `assert.strictEqual(await page.url(), url)` | `await expect(page).toHaveURL(url)` |
| `assert.strictEqual(await page.title(), t)` | `await expect(page).toHaveTitle(t)` |
| `assert.isTrue(await el.isVisible())` | `await expect(el).toBeVisible()` |
| `assert.isFalse(await el.isVisible())` | `await expect(el).toBeHidden()` |
| `assert.isTrue(await el.isEnabled())` | `await expect(el).toBeEnabled()` |
| `assert.isFalse(await el.isEnabled())` | `await expect(el).toBeDisabled()` |
| `assert.isTrue(await el.isChecked())` | `await expect(el).toBeChecked()` |
| `assert.include(await el.getText(), 'x')` | `await expect(el).toContainText('x')` |
| `assert.equal(await el.getAttribute(a), v)` | `await expect(el).toHaveAttribute(a, v)` |

### 📋 Select / Dropdowns

| Selenium | Playwright |
|---|---|
| `new Select(el).selectByVisibleText(text)` | `el.selectOption({ label: text })` |
| `new Select(el).selectByValue(val)` | `el.selectOption(val)` |
| `new Select(el).selectByIndex(n)` | `el.selectOption({ index: n })` |
| `new Select(el).getOptions()` | `el.locator('option').all()` |
| `new Select(el).getFirstSelectedOption()` | `el.locator('option:checked').first()` |
| `new Select(el).getAllSelectedOptions()` | `el.locator('option:checked').all()` |
| `new Select(el).deselectAll()` | `el.evaluate(el => el.selectedIndex = -1)` |

### 🪟 Windows, Frames & Alerts

| Selenium | Playwright |
|---|---|
| `driver.switchTo().frame(el)` | `page.frameLocator(sel)` *(manual refactor needed)* |
| `driver.switchTo().defaultContent()` | *(removed — Playwright scope is implicit)* |
| `driver.switchTo().alert().accept()` | `page.on('dialog', d => d.accept())` |
| `driver.switchTo().alert().dismiss()` | `page.on('dialog', d => d.dismiss())` |
| `driver.switchTo().alert().getText()` | `dialog.message()` |
| `driver.getWindowHandles()` | `context.pages()` |
| `driver.close()` | `page.close()` |

### 🍪 Cookies

| Selenium | Playwright |
|---|---|
| `driver.manage().addCookie({name,value})` | `context.addCookies([{name, value, url}])` |
| `driver.manage().getCookies()` | `context.cookies()` |
| `driver.manage().getCookieNamed(n)` | `(await context.cookies()).find(c => c.name === n)` |
| `driver.manage().deleteAllCookies()` | `context.clearCookies()` |

### ⚡ JavaScript Execution

| Selenium | Playwright |
|---|---|
| `driver.executeScript('arguments[0].click()', el)` | `el.click()` |
| `driver.executeScript('arguments[0].scrollIntoView()', el)` | `el.scrollIntoViewIfNeeded()` |
| `driver.executeScript('return arguments[0].innerHTML', el)` | `el.innerHTML()` |
| `driver.executeScript('return arguments[0].value', el)` | `el.inputValue()` |
| `driver.executeScript('return document.title')` | `page.title()` |
| `driver.executeScript(script, args)` | `page.evaluate(script, args)` |
| `driver.executeAsyncScript(…)` | `page.evaluate(…)` |

### 🎹 Keyboard (Actions API)

| Selenium | Playwright |
|---|---|
| `new Actions(driver).sendKeys(Key.ENTER).perform()` | `page.keyboard.press('Enter')` |
| `new Actions(driver).keyDown(Key.SHIFT).perform()` | `page.keyboard.down('Shift')` |
| `new Actions(driver).keyUp(Key.SHIFT).perform()` | `page.keyboard.up('Shift')` |

### 🐭 Mouse (Actions API)

| Selenium | Playwright |
|---|---|
| `new Actions(driver).moveToElement(el).perform()` | `el.hover()` |
| `new Actions(driver).click(el).perform()` | `el.click()` |
| `new Actions(driver).doubleClick(el).perform()` | `el.dblclick()` |
| `new Actions(driver).contextClick(el).perform()` | `el.click({ button: 'right' })` |
| `new Actions(driver).dragAndDrop(src,tgt).perform()` | `src.dragTo(tgt)` |

### 🏗️ Test Structure

| Selenium (Mocha/Jasmine) | Playwright |
|---|---|
| `describe('…', fn)` | `test.describe('…', fn)` |
| `context('…', fn)` | `test.describe('…', fn)` |
| `it('…', fn)` | `test('…', async ({ page }) => {})` |
| `it.only('…', fn)` | `test.only('…', fn)` |
| `it.skip('…', fn)` | `test.skip('…', fn)` |
| `before(fn)` | `test.beforeAll(fn)` |
| `after(fn)` | `test.afterAll(fn)` |
| `beforeEach(fn)` | `test.beforeEach(async ({ page }) => {})` |
| `afterEach(fn)` | `test.afterEach(fn)` |
| `fdescribe / xdescribe` | `test.describe.only / test.describe.skip` |
| `fit / xit` | `test.only / test.skip` |
| `async function test() {}` | `test('migrated: file.js', async ({ page }) => {})` |

### 🧩 Page Object Model

**Input (Selenium POM):**
```js
class LoginPage extends BasePage {
  constructor(driver) {
    super(driver, BASE_URL);
    this.driver = driver;
  }
  async login(user, pass) {
    const el = await this.driver.findElement(By.id('username'));
    await el.sendKeys(user);
    await this.driver.findElement(By.css('[type="submit"]')).click();
  }
}
```

**Output (Playwright POM):**
```js
class LoginPage extends BasePage {
  constructor(page) {
    super(page, BASE_URL);
    this.page = page;
  }
  async login(user, pass) {
    const el = this.page.locator('#username');
    await el.fill(user);
    await this.page.locator('[type="submit"]').click();
  }
}
```

---

## ⚠️ What Needs Manual Review

Some patterns cannot be fully automated. The converter flags these with warnings in the report:

| Pattern | Reason |
|---|---|
| `switchTo().frame(el)` | Playwright uses `frameLocator()` — requires structural refactor around the frame scope |
| `switchTo().window(handle)` | Playwright uses `context.pages()` array — window switching strategy differs |
| `alert().getText()` | Dialog handlers must be registered **before** the triggering action |
| Mixed `sendKeys(text, Key.ENTER)` | Expanded to `fill()` + `press()` — verify sequencing |
| `executeAsyncScript()` | Playwright `evaluate()` supports async natively — verify callback pattern |
| `getCssValue()` | Converted to `evaluate()` — verify CSS property names |
| Complex `driver.wait()` with custom predicates | Custom `until.` conditions can't be auto-mapped |

---

## 📊 Migration Report

After each run, a single self-contained HTML report is written to the output directory:

### `evolve-report.html`

Open it in any browser — no server needed. The report includes:

| Section | What you see |
|---|---|
| **Header** | Run timestamp, Evolve version, Selenium → Playwright label |
| **Meta bar** | Input dir, output dir, extensions processed, run mode |
| **Stats cards** | Processed / Converted / Copied / Warnings / Errors counts |
| **Coverage bar** | % of files successfully converted |
| **File list** | Every file with a status badge (Converted / Copied / Error) |
| **Per-file warnings** | Expandable list of patterns that need manual review |
| **Per-file transforms** | Expandable chip grid showing which of the 16 stages fired |

The report is styled in a minimalist **purple and white** theme (Apple-inspired design) and is fully self-contained — embed it in a PR description, email it to your team, or archive it alongside the converted tests.

> 📊 **Live example:** [output/hdfc/evolve-report.html](output/hdfc/evolve-report.html) — generated from the HDFC Bank POM conversion (3 files, 22 warnings flagged)

---

## 🏆 Custom Playwright Test Results Reporter

Evolve ships a **plug-and-play HTML reporter** for Playwright in a bold **red & gold** theme — completely independent of Playwright's built-in HTML reporter.

### Features

| Feature | Details |
|---|---|
| **Dark header** | Deep crimson (`#1A0A00`) gradient with gold accents |
| **5 stat cards** | Total / Passed / Failed / Skipped / Duration at a glance |
| **Pass-rate bar** | Green (100%), gold (≥70%), red (below 70%) |
| **Suite grouping** | Tests nested under their describe block with colored left border |
| **Error details** | `<details>` expandable blocks with red monospace error text |
| **Self-contained** | Single `.html` file — no server, no CDN dependencies |

### Drop it into any Playwright project

**Step 1** — Copy the reporter file:
```
reporter/html-reporter.js  →  your-project/reporter/html-reporter.js
```

**Step 2** — Register it in `playwright.config.js`:
```js
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  reporter: [
    ['list'],
    ['./reporter/html-reporter.js', { outputFile: 'test-results/report.html' }],
  ],
});
```

**Step 3** — Run your tests:
```bash
npx playwright test
# → report written to test-results/report.html
```

> 🏆 **Live example:** [output/hdfc/test-results/report.html](output/hdfc/test-results/report.html) — HDFC Bank homepage tests (13/13 passing)

---

## 🏦 Real-World Example — HDFC Bank Homepage

This end-to-end example validates the entire Evolve pipeline against a live, production website.

### What was built

| Step | Description |
|---|---|
| **Input** | Selenium POM test suite for [hdfcbank.com](https://www.hdfcbank.com) — `BasePage`, `HDFCHomePage`, 13 Mocha tests |
| **Convert** | `npx evolve --in ./input/hdfc --out ./output/hdfc` — 3 files converted, 22 patterns flagged |
| **Run** | `npx playwright test` from `output/hdfc/` — 13/13 tests pass against live HDFC website |
| **Report** | Custom red/gold reporter generates `test-results/report.html` |

### Tests covered

| # | Test |
|---|---|
| 1 | Homepage loads with correct title containing "hdfc" |
| 2 | All 6 primary nav tabs visible (Personal / NRI / HNI / Wholesale / Agri / MSME) |
| 3 | LOGIN button visible in the header |
| 4 | Hero banner h1 text is non-empty |
| 5 | Products radio selected by default |
| 6 | Services radio activates on click |
| 7 | Apply Now and Know More buttons in DOM |
| 8 | ASK EVA search bar is enabled |
| 9 | EVA search bar accepts text input |
| 10 | Discover Products nav item is attached |
| 11 | What's New section visible after scroll |
| 12 | Page URL matches `/hdfc/i` |
| 13 | Page screenshot captured successfully |

### Lessons learned during live testing

| Issue | Fix |
|---|---|
| Cloudfront WAF blocking headless Chrome | Added real `userAgent` string + `Accept-Language` header to `playwright.config.js` |
| URL redirects (`hdfcbank.com` → `hdfc.bank.in`) | Used `/hdfc/i` regex instead of exact URL match |
| h1 hidden by CSS carousel animation | Used `.evaluate(el => el.textContent)` to bypass visibility check |
| Radio inputs visually hidden | Clicked `label[for="services"]` instead of the hidden `<input>` |
| Multiple DOM copies of nav (desktop/mobile/mega-menu) | Scoped to `a.nav_inner_anchor[data-value="X"]` + `.first()` |
| Hidden dropdown links | Used `toBeAttached()` instead of `toBeVisible()` |

---

## 🏭 Industry Patterns Supported

| Pattern | Status |
|---|---|
| ✅ Mocha `describe/it/before/after` | Fully converted |
| ✅ Jasmine `describe/it/beforeEach/afterEach` | Fully converted |
| ✅ `fit / xit / fdescribe / xdescribe` | Fully converted |
| ✅ Class-based Page Object Model | Constructor + `this.driver` rewired |
| ✅ Inheritance (`extends BasePage`) | `super(driver)` → `super(page)` |
| ✅ Module pattern (`module.exports`) | Preserved |
| ✅ ES Modules (`import/export`) | Import style auto-detected and preserved |
| ✅ Inline `new Select(el).method()` | Fully converted |
| ✅ `const sel = new Select(el); sel.method()` | Variable tracked and removed |
| ✅ Actions API chains | Decomposed into sequential Playwright calls |
| ✅ Async/await patterns | Preserved and corrected (removes stray `await` on locators) |
| ✅ Multi-file projects with POM | Full folder structure mirrored |
| ⚠️ Custom `until.` conditions | Warns and preserves |
| ⚠️ Frame-scoped interactions | Warns and creates `frameLocator` stub |
| ⚠️ Multi-window workflows | Warns with `context.pages()` guidance |

---

## 🛠️ How It Works

The converter uses a **16-stage AST transform pipeline**:

```
Selenium Source
      │
      ▼
[01] Test Structure      describe/it/before/after → test.describe/test/hooks
[02] Page Objects        class POM rewiring: driver → page
[03] Locators            By.* → page.locator/getByText/getByRole
[04] Navigation          driver.get/navigate → page.goto/goBack/goForward
[05] Element Actions     sendKeys/getText/isDisplayed → fill/textContent/isVisible
[06] Keyboard            Actions API keyboard → page.keyboard.*
[07] Mouse Actions       hover/dragAndDrop → el.hover/el.dragTo
[08] Waits               driver.wait(until.*) → waitForSelector/waitForURL
[09] Assertions          assert.* → expect(…).toHaveText/toBeVisible
[10] Select              Select.selectBy* → el.selectOption
[11] Windows/Frames      switchTo → frameLocator/context.pages
[12] Screenshots         takeScreenshot → screenshot()
[13] Cookies             manage().cookies → context.cookies/addCookies
[14] JS Execution        executeScript → page.evaluate
[15] Driver Cleanup      Remove Builder/new Builder/driver.quit
[16] Imports             Remove selenium imports, add @playwright/test
      │
      ▼
Playwright Output (Prettier-formatted)
```

Each transform module:
- Operates on the AST using jscodeshift
- Returns `{ code, warnings }`
- Is independently testable
- Never silently drops code — always warns when conversion is partial

---

## ➕ Extending the Converter

Adding a new transform is straightforward:

```js
// src/transforms/17-my-transform.js
const jscodeshift = require('jscodeshift');
const j = jscodeshift.withParser('babylon');

function run(code, { filePath }) {
  const root = j(code);
  const warnings = [];

  // Use jscodeshift's collection API to find and replace patterns
  root
    .find(j.CallExpression, { callee: { property: { name: 'mySeleniumMethod' } } })
    .forEach((p) => {
      p.node.callee.property.name = 'myPlaywrightMethod';
    });

  return { code: root.toSource(), warnings };
}

module.exports = { name: '17-my-transform', run };
```

Then add it to `src/transforms/index.js`:
```js
require('./17-my-transform'),
```

---

## 🔮 Future Enhancements

- [ ] TypeScript-aware transforms (type annotations, interface updates)
- [ ] `playwright.config.ts` generation from Selenium capabilities
- [ ] Self-healing test integration (AI-powered locator suggestions for unresolved patterns)
- [ ] Parallel processing for large codebases
- [x] HTML migration report (purple/white Apple-style theme)
- [x] Custom Playwright test results reporter (red/gold theme)
- [x] Real-world POM validation (HDFC Bank, 13/13 passing)
- [ ] Support for WebdriverIO syntax (partial overlap with Selenium)

---

## 📄 License

MIT — use freely, modify freely, contribute back if it helps you.

---

> **Evolve** — built for engineers who value automation over manual effort. Run one command and let the tool handle 80–90% of the migration; spend your time only on the edge cases that truly need human judgment.
