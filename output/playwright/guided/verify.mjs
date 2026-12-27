import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeFileSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PW_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PW_EXE });
const page = await browser.newPage({
  viewport: { width: 1440, height: 1000 },
  reducedMotion: 'reduce',
});
const base = 'http://127.0.0.1:' + (process.env.PORT || 3423) + '/?view=';
const dir = fileURLToPath(new URL('.', import.meta.url));
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (dialog) => dialog.accept());
const guide = page.getByTestId('guide');
const btn = (name) => guide.getByRole('button', { name, exact: true });
const click = (name) => btn(name).click();
const step = (k) => guide.locator('nav button').nth(k).click();
const write = async (v) => {
  for (const field of await guide.locator('textarea:visible').all()) await field.fill(v);
};
async function shot(name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    document.querySelector('.g-book')?.scrollIntoView({ block: 'start', behavior: 'instant' });
  });
  await page.waitForTimeout(220);
  await page.screenshot({ path: dir + name + '.png', animations: 'disabled' });
}

page.setDefaultTimeout(12000);
const size = async (mobile) =>
  page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 1000 });
const get = (id) => page.getByTestId(id);
const reports = [];
async function inspect() {
  const issues = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > innerWidth + 1,
    bad: /\b(NaN|undefined|Infinity)\b/.test(document.body.innerText),
    math: document.querySelectorAll('.katex-error').length,
  }));
  assert.deepEqual(issues, { overflow: false, bad: false, math: 0 });
}
try {
  await page.goto(base + 'directory');
  const links = page.locator('article a[href*="guide="]');
  await links.first().waitFor();
  const urls = await links.evaluateAll((nodes) => nodes.map((n) => n.href));
  assert.equal(urls.length, 31);
  await get('directory-filter-transport').click();
  assert.equal(await links.count(), 6);
  await shot('catalog');
  await get('directory-search-input').fill('gradient');
  assert.ok((await links.count()) >= 1);
  await size(true);
  await inspect();
  await get('directory-search-input').fill('unmatched-test');
  await page.getByText('Reset Filters').click();
  assert.equal(await links.count(), 31);
  for (const url of urls) {
    const id = new URL(url).searchParams.get('guide');
    console.log(id);
    await size(false);
    await page.goto(url);
    await get('guide-' + id).waitFor();
    await inspect();
    await guide.getByRole('checkbox').check();
    if (id === 'heat') {
      await shot('prepare');
      await click('Learn & Theory · Equations');
      await page
        .locator('.study-nav button[aria-pressed=true]')
        .filter({ hasText: 'Equations' })
        .waitFor();
      await step(0);
      await btn('Next · Predict').focus();
      await page.keyboard.press('Enter');
      await write('Test entry for persistence');
      await shot('prediction');
      await click('Back');
      await step(1);
      assert.equal(
        await guide.locator('textarea').first().inputValue(),
        'Test entry for persistence',
      );
    }
    await step(2);
    await inspect();
    if (id === 'reactor') await shot('setup');
    await click('Load initial conditions');
    await step(3);
    const total = await guide.locator('.g-body button[aria-pressed]').count();
    assert.ok(total >= 3);
    for (let k = 1; k <= total; k++) {
      if (k > 1) {
        await click('Trial ' + k);
        assert.ok(await btn('Record trial ' + k).isDisabled());
        await click('Load trial ' + k);
      }
      await btn('Record trial ' + k).waitFor();
      assert.ok(await btn('Record trial ' + k).isEnabled(), await guide.innerText());
      await click('Record trial ' + k);
      await btn('Replace trial ' + k).waitFor();
      if (id === 'heat' && k === 1) {
        await click('Replace trial 1');
        const inlet = page.locator('#bench-parameters input[type=number]').first();
        await inlet.fill('10');
        await inlet.blur();
        assert.ok(await btn('Replace trial 1').isDisabled());
        await guide.getByText(/Invalid operating point/).waitFor();
        await shot('invalid');
        await click('Load trial 1');
      }
    }
    if (id === 'pellet') await shot('experiment');
    await step(4);
    const rows = guide.locator('tbody tr');
    assert.equal(await rows.count(), total);
    await inspect();
    if (id === 'heat') {
      await guide.locator('.g-details summary').first().click();
      await click('Remove trial');
      assert.equal(await rows.count(), total - 1);
      await step(3);
      await click('Trial 1');
      await click('Load trial 1');
      await click('Record trial 1');
      await step(4);
      for (const d of await guide.locator('.g-details summary').all()) {
        await d.click();
        await write('Persistence check, test only');
        await d.click();
      }
      const dl = page.waitForEvent('download');
      await click('Trial CSV');
      const body = readFileSync(await (await dl).path(), 'utf8');
      assert.ok(
        body.includes('Simulated,Heat duty,120 kW') &&
          body.includes('Student,Observation,"Persistence check, test only"'),
      );
    }
    if (id === 'polarization') await shot('record');
    await step(5);
    await get('study-metrics').waitFor();
    if (id === 'heat') {
      // The delete and repeat exercise above leaves the apparatus at trial 1.
      await guide.getByText('Live controls match recorded trial 1.').waitFor();
      await click('Load trial ' + total);
    }
    await guide.getByText('Live controls match recorded trial ' + total + '.').waitFor();
    await inspect();
    if (id === 'absorption') await shot('analysis');
    if (id === 'heat') await write('Test entry');
    await step(6);
    if (id === 'heat') {
      await guide.getByText(/Test entry for persistence/).waitFor();
      await write('Test entry');
    }
    await step(7);
    if (id === 'heat') {
      await write('Test entry');
      await guide.getByText('Notebook complete').waitFor();
    }
    await page.reload();
    await get('guide-' + id).waitFor();
    await guide.getByText('Trial 1 ·', { exact: false }).first().waitFor();
    if (id === 'heat') {
      await guide.getByText('Notebook complete').waitFor();
      await shot('complete');
    }
    await size(true);
    if ((await page.locator('html.dark').count()) === 0)
      await page.locator('[data-testid=theme-toggle-button]:visible').first().click();
    await page.locator('html.dark').waitFor();
    for (const k of [0, 2, 3, 4, 6]) {
      await step(k);
      await inspect();
      if (
        (k === 0 && id === 'flash') ||
        (k === 2 && id === 'control') ||
        (k === 3 && id === 'front') ||
        (k === 4 && id === 'recycle') ||
        (k === 6 && id === 'kinetics')
      )
        await shot(id + '-mobile');
    }
    await click('Explore');
    await get('guide-' + id).waitFor({ state: 'detached' });
    await click('Guided experiment');
    await get('guide-' + id).waitFor();
    assert.ok((await guide.locator('nav [aria-current]').innerText()).includes('Discuss'));
    await step(4);
    assert.equal(await rows.count(), total);
    assert.ok(
      await guide
        .locator('thead th')
        .first()
        .evaluate(
          (th) =>
            th.scrollWidth <= th.clientWidth + 1 && getComputedStyle(th).whiteSpace === 'nowrap',
        ),
    );
    if (id === 'heat') {
      await click('Reset activity');
      await step(4);
      assert.equal(await rows.count(), 0);
    }
    await page.locator('[data-testid=theme-toggle-button]:visible').first().click();
    reports.push({ id, total });
  }
  assert.deepEqual(errors, []);
  writeFileSync(
    dir + 'verification.json',
    JSON.stringify({ browser: browser.version(), reports, errors }, null, 2),
  );
  console.log(
    'Checked',
    reports.length,
    'activities',
    reports.reduce((s, r) => s + r.total, 0),
    'trials',
  );
} catch (e) {
  console.log(errors);
  await page.screenshot({ path: '.playwright-cli/failure.png' });
  throw e;
} finally {
  await browser.close();
}
