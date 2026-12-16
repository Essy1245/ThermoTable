// Real application flows for the public guide. Update selectors and copy together
// when a control's meaning changes. No synthetic table images or external services.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readdir, copyFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, basename } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'public/guide/images');
const staging = await mkdtemp(join(tmpdir(), 'tabs-guide-'));
const out = staging + '/';
const baseURL = process.env.GUIDE_BASE_URL || 'http://127.0.0.1:5193/';
let server, browser;
try {
  if (!process.env.GUIDE_BASE_URL) {
    server = spawn(process.execPath, [join(root,'node_modules/vite/bin/vite.js'), '--host','127.0.0.1','--port','5193','--strictPort'], {cwd:root, stdio:'inherit'});
    let exited = false;
    server.on('exit', () => {exited = true;});
    server.on('error', () => {exited = true;});
    const deadline = Date.now() + 30000;
    while (true) {
      if (exited) throw new Error('Guide preview server exited before becoming ready');
      try {if ((await fetch(baseURL)).ok) break;} catch {}
      if (Date.now() > deadline) throw new Error('Guide preview server did not start');
      await new Promise(resolve => setTimeout(resolve, 200));
    }
  }
  browser = await chromium.launch({headless:true, ...(process.env.GUIDE_BROWSER_PATH ? {executablePath:process.env.GUIDE_BROWSER_PATH} : {})});
const page = await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1,colorScheme:'light',acceptDownloads:true});
page.setDefaultTimeout(15000);
page.on('dialog',d=>d.accept());
async function shot(name,clip) {await page.mouse.move(0,0); await page.screenshot({path:out+name+'.png',...(clip?{clip}: {})});}
async function marks(entries) {
 for (const [selector,n] of entries) {
 const b=await page.locator(selector).first().boundingBox();
 if(!b) throw new Error(selector);
 await page.evaluate(({b,n})=>{const d=document.createElement('div');d.dataset.guideMark='';d.textContent=n;Object.assign(d.style,{position:'fixed',left:Math.max(3,b.x+b.width/2-12)+'px',top:(b.y+b.height+3)+'px',width:'24px',height:'24px',background:'#1c0582',color:'#fff',border:'2px solid white',borderRadius:'50%',font:'bold 13px/20px system-ui',textAlign:'center',zIndex:'999999',boxShadow:'0 1px 5px #0005',pointerEvents:'none'});document.body.append(d);},{b,n});
 }
}
async function unmark(){await page.locator('[data-guide-mark]').evaluateAll(es=>es.forEach(e=>e.remove()));}
await page.goto(baseURL); await page.evaluate(()=>document.fonts.ready);
// Show the selected states next to the controls that create them.
const firstRow = page.locator('tr[data-row-key="0"]');
const volumeHeader = page.locator('th[data-col-id="vf"]');
await firstRow.getByTitle('Highlight row', {exact:true}).last().click();
const headerTop = Math.floor((await page.locator('table thead').first().boundingBox()).y);
await shot('highlighted-row', {x:0,y:headerTop,width:720,height:245});
await firstRow.getByTitle('Unpin row', {exact:true}).last().click();
await volumeHeader.getByTitle('Highlight column', {exact:true}).click();
await shot('highlighted-column', {x:0,y:headerTop,width:720,height:245});
await firstRow.getByTitle('Highlight row', {exact:true}).last().click();
await marks([['[title="Switch Table"]',1],['[aria-label="Value to jump to"]',2],['[aria-label="Add interpolated row"]',3],['[aria-label="Screen capture snippet"]',4],['tr[data-row-key="0"] button[title="Unpin row"]',5],['th[data-col-id="vf"] button',6]]);
await shot('overview',{x:0,y:0,width:1440,height:490});await unmark();
await firstRow.getByTitle('Unpin row', {exact:true}).last().click();
await volumeHeader.getByTitle('Remove highlight', {exact:true}).click();
await page.getByTitle('Switch Table',{exact:true}).click();
await shot('table-switcher',{x:100,y:0,width:530,height:470});
await page.getByTitle('Switch Table',{exact:true}).click();
await page.getByLabel('Value to jump to',{exact:true}).fill('100');await page.getByRole('button',{name:'Jump',exact:true}).click();
await page.locator('tr[data-row-key="20"]').getByTitle('Highlight row',{exact:true}).last().click();
await page.locator('tr[data-row-key="21"]').getByTitle('Highlight row',{exact:true}).last().click();
await page.getByLabel('Add interpolated row',{exact:true}).click();
await page.getByPlaceholder('Enter decimals...').fill('102');
await page.waitForFunction(()=>[...document.querySelectorAll('button')].some(b=>b.textContent.trim()==='Insert & Solve Row'&&!b.disabled));
await shot('interpolation',{x:470,y:230,width:500,height:450});
await page.getByRole('button',{name:'Insert & Solve Row',exact:true}).click();
await page.getByTitle('Show step-by-step linear interpolation equation',{exact:true}).click();
await shot('interpolated-row',{x:0,y:0,width:1440,height:600});
await page.getByLabel('Screen capture snippet',{exact:true}).click();
await page.getByRole('button',{name:'None',exact:true}).first().click();
async function renderAfter(action) {
  const previous = await page.locator('img[alt$=" snippet"]').evaluateAll(images => images[0]?.getAttribute('src') ?? null);
  await action();
  await page.waitForFunction(previous => {
    const img = document.querySelector('img[alt$=" snippet"]');
    return img && img.src !== previous && img.complete && img.naturalWidth > 0;
  }, previous);
}
for (const label of [/^Temp/,/^Psat/,/^hf$/,/^hfg$/,/^hg$/]) {
  await renderAfter(() => page.getByRole('button',{name:label,exact:true}).click());
}
await renderAfter(() => page.getByTitle('Circle this value in snippet',{exact:true}).nth(7).click());
// Wait for the real canvas renderer to create its image.
await page.locator('img[alt$=" snippet"]').waitFor(); await page.locator('img[alt$=" snippet"]').evaluate(img=>img.decode());

await shot('snippet-editor',{x:370,y:30,width:700,height:840});
const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download',exact:true}).click();
await (await downloadPromise).saveAs(out+'snippet-example.png');
await page.getByTitle('Close (Esc)',{exact:true}).click();
await page.getByTitle('Switch Table',{exact:true}).click();
await page.getByPlaceholder('Search table (e.g. A17, A-4, water)...').fill('A6');
await page.getByText('Table A-6:',{exact:false}).click();

await shot('isobars',{x:0,y:0,width:1440,height:650});
await page.setViewportSize({width:1100,height:900});
await page.getByTitle('Pin block to top',{exact:true}).first().click();
await page.getByTitle('Pin block to top',{exact:true}).first().click();
await page.getByRole('heading',{name:'Pinned Isobars',exact:true}).scrollIntoViewIfNeeded();
await shot('pinned-isobars',{x:0,y:0,width:1100,height:620});
await page.getByTitle('Unpin',{exact:true}).first().click();
await page.getByTitle('Unpin',{exact:true}).first().click();
await page.getByLabel('Add interpolated row',{exact:true}).click();
await page.getByRole('button',{name:'Add Interpolated Pressure',exact:true}).first().click();
await page.getByPlaceholder('Enter pressure...').fill('0.03');
await page.getByRole('button',{name:'Add Interpolated Pressure',exact:true}).last().click();
const calculatedCard = page.getByLabel('Remove interpolated pressure block',{exact:true}).locator('../..');
await calculatedCard.getByTitle('Pin block to top',{exact:true}).click();
await page.getByTitle('Pin block to top',{exact:true}).first().click();
await page.getByRole('heading',{name:'Pinned Isobars',exact:true}).scrollIntoViewIfNeeded();
await shot('interpolated-pressure',{x:0,y:0,width:1100,height:680});
await page.setViewportSize({width:390,height:844});
await page.getByTitle('Switch Table',{exact:true}).click();
await page.getByPlaceholder('Search table (e.g. A17, A-4, water)...').fill('A4');
await page.getByText('Table A-4:',{exact:false}).click();
await page.getByRole('link',{name:'Guide',exact:true}).waitFor();
await shot('mobile-table');
await page.getByLabel('Open menu: jump, interpolate, snippet',{exact:true}).click();
await shot('mobile-actions');
await page.setViewportSize({width:390,height:844});
// Verify the staged images, including new examples not copied to public yet.
await page.route('**/guide/images/*.png', route => route.fulfill({
  path: join(staging, basename(new URL(route.request().url()).pathname)),
  contentType: 'image/png',
}));
await page.goto(new URL('guide/index.html', baseURL).href);
await page.locator('.chapters').waitFor();
await page.locator('img').evaluateAll(images => images.forEach(img => img.loading = 'eager'));
await page.evaluate(async () => Promise.all([...document.images].filter(img => img.getAttribute('src')).map(img => img.decode())));
if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) {
  throw new Error('The visual guide overflows its mobile viewport');
}
await mkdir(output, {recursive:true});
for (const name of await readdir(staging)) await copyFile(join(staging,name), join(output,name));
console.log(`Refreshed ${(await readdir(staging)).length} guide images and verified the mobile guide.`);
} finally {
  await browser?.close();
  server?.kill('SIGTERM');
  await rm(staging, {recursive:true,force:true});
}
