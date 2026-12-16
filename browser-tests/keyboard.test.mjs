import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const baseURL = 'http://127.0.0.1:5194/';
let browser, server;
before(async () => {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', '5194', '--strictPort'], {cwd:root, stdio:'pipe'});
  let startupError;
  server.on('error', error => {startupError = error;});
  server.on('exit', code => {startupError = new Error(`Keyboard test server exited: ${code}`);});
  const deadline = Date.now() + 30000;
  while (true) {
    if (startupError) throw startupError;
    try {if ((await fetch(baseURL)).ok) break;} catch {}
    if (Date.now() > deadline) throw new Error('Keyboard test server startup timed out');
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({headless:true, ...(process.env.GUIDE_BROWSER_PATH ? {executablePath:process.env.GUIDE_BROWSER_PATH} : {})});
});
after(async () => {await browser?.close();server?.kill('SIGTERM');});

async function openPage(t, width = 390) {
  const context = await browser.newContext({viewport:{width,height:844}, isMobile:width < 768, hasTouch:width < 768});
  t.after(() => context.close());
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  // The application has local fonts; avoid depending on Google's CDN in regressions.
  await page.route('https://fonts.googleapis.com/**', route => route.abort());
  await page.goto(baseURL, {waitUntil:'domcontentloaded'});
  await page.getByTitle('Switch Table', {exact:true}).waitFor();
  return page;
}
async function focused(input) {
  await input.waitFor({state:'visible'});
  await input.evaluate(el => new Promise((resolve, reject) => {
    const deadline = Date.now() + 3000;
    const check = () => el === document.activeElement ? resolve() : Date.now() > deadline ? reject(new Error('Jump input was not focused')) : requestAnimationFrame(check);
    check();
  }));
}
async function switchTo(page, query) {
  await page.getByTitle('Switch Table', {exact:true}).click();
  const search = page.getByPlaceholder('Search table (e.g. A17, A-4, water)...');
  await search.fill(query);
  await search.press('Enter');
  await search.waitFor({state:'hidden'});
}

test('mobile Ctrl/Cmd+K opens the visible jump input, refocuses it, and Enter jumps', async t => {
  const page = await openPage(t);
  await page.keyboard.press('Control+k');
  const input = page.getByRole('spinbutton', {name:'Value to jump to',exact:true});
  await focused(input);
  await input.fill('100');
  await page.keyboard.press('Tab');
  assert.equal(await page.getByRole('combobox', {name:'Jump property',exact:true}).evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('Meta+k');
  await focused(input);
  assert.equal(await input.inputValue(), '100');
  await input.press('Enter');
  await input.waitFor({state:'hidden'});
  await page.waitForFunction(() => document.querySelector('tr[data-row-key="20"] [data-pin-cell]')?.className.includes('indigo'));
  await page.keyboard.press('Control+Shift+k');
  await focused(input);
  await page.keyboard.press('Escape');
  await input.waitFor({state:'hidden'});
});

test('mobile Tab opens the switcher; typing and Shift+Tab keep native navigation', async t => {
  const page = await openPage(t);
  const search = page.getByPlaceholder('Search table (e.g. A17, A-4, water)...');
  await page.keyboard.press('Tab');
  await focused(search);
  await search.fill('A6');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert.equal(await search.evaluate(el => el === document.activeElement), false);
  await page.keyboard.press('Shift+Tab');
  assert.equal(await search.isVisible(), true);
  await page.keyboard.press('Escape');
  await search.waitFor({state:'hidden'});
  await page.getByTitle('Switch Table', {exact:true}).focus();
  await page.keyboard.press('Shift+Tab');
  assert.equal(await search.count(), 0);
});

test('mobile pressure and substance lookup focus the correct field', async t => {
  const page = await openPage(t);
  await switchTo(page, 'A6');
  await page.keyboard.press('Control+k');
  const pressure = page.getByRole('spinbutton', {name:'Pressure to jump to',exact:true});
  await focused(pressure);
  await pressure.fill('0.05');
  await pressure.press('Enter');
  await pressure.waitFor({state:'hidden'});
  await switchTo(page, 'A1');
  await page.keyboard.press('Meta+k');
  const substance = page.getByRole('textbox', {name:'Substance or formula to jump to',exact:true});
  await focused(substance);
  await substance.fill('water');
  await substance.press('Enter');
  await substance.waitFor({state:'hidden'});
});

test('jump follows the visible layout after resizing across the mobile breakpoint', async t => {
  const page = await openPage(t, 1280);
  await page.keyboard.press('Control+k');
  await focused(page.getByRole('spinbutton', {name:'Value to jump to',exact:true}));
  await page.setViewportSize({width:390,height:844});
  await page.keyboard.press('Control+k');
  await focused(page.getByRole('spinbutton', {name:'Value to jump to',exact:true}));
  await page.setViewportSize({width:1280,height:844});
  await page.keyboard.press('Control+k');
  await focused(page.locator('input[aria-label="Value to jump to"]').first());
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await focused(page.getByRole('spinbutton', {name:'Value to jump to',exact:true}));
});

test('mobile snippet Copy and Escape work without sending focus behind the modal', async t => {
  const page = await openPage(t);
  await page.evaluate(() => {
    window.copyCalls = 0;
    Object.defineProperty(navigator, 'clipboard', {configurable:true,value:{write:async () => {window.copyCalls++;}}});
  });
  await page.locator('tr[data-row-key="0"] button[title="Highlight row"]').click();
  await page.getByLabel('Open menu: jump, interpolate, snippet', {exact:true}).click();
  await page.getByRole('button', {name:/Capture Snippet/}).click();
  await page.getByRole('img', {name:'Table A-4 snippet',exact:true}).evaluate(img => img.decode());
  await page.keyboard.press('Control+k');
  assert.equal(await page.getByLabel('Close menu', {exact:true}).count(), 0);
  // Row-checkbox focus must not disable the image-copy shortcut.
  await page.getByRole('checkbox').first().focus();
  await page.keyboard.press('Control+c');
  await page.waitForFunction(() => window.copyCalls === 1);
  await page.keyboard.press('Meta+c');
  await page.waitForFunction(() => window.copyCalls === 2);
  await page.keyboard.press('Escape');
  await page.getByRole('img', {name:'Table A-4 snippet',exact:true}).waitFor({state:'hidden'});
});

test('Escape closes table notes and isobar filters; interpolation retains focus', async t => {
  const page = await openPage(t, 1280);
  await page.getByTitle('Toggle table description & notes', {exact:true}).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByTitle('Toggle table description & notes', {exact:true}).getAttribute('aria-expanded'), 'false');
  await switchTo(page, 'A6');
  await page.getByRole('button', {name:'Filter Isobars',exact:true}).click();
  await page.getByRole('button', {name:'Enable All',exact:true}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('button', {name:'Enable All',exact:true}).count(), 0);
  await page.getByLabel('Add interpolated row', {exact:true}).click();
  const value = page.getByPlaceholder('Enter decimals...');
  await value.fill('125');
  await page.keyboard.press('Control+k');
  await focused(value);
  assert.equal(await value.inputValue(), '125');
  await page.keyboard.press('Escape');
  await value.waitFor({state:'hidden'});
});
