import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PW_MODULE || 'playwright');
const dir = process.env.PW_OUTPUT || fileURLToPath(new URL('.', import.meta.url));
const base = 'http://127.0.0.1:' + (process.env.PORT || 3418) + '/?view=';
const browser = await chromium.launch({executablePath:process.env.PW_EXE});
const page = await browser.newPage();
page.setDefaultTimeout(7000);
const reports = [],
  errors = [];
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text());
});
page.on('pageerror', (e) => errors.push(e.message));
const find = (id) => page.getByTestId(id);
const click = (id) => find(id).click();
const button = (name) =>
  page
    .getByRole('button', { name, exact: typeof name === 'string' })
    .first()
    .click();
async function inspect() {
  const r = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > innerWidth,
    overlap:
      document.querySelector('[data-testid=studio-lab-switcher]').getBoundingClientRect().right >
      document.querySelector('[data-testid=studio-save-run]').getBoundingClientRect().left + 0.1,
    math: document.querySelectorAll('.katex-error').length,
    bad: /\b(NaN|Infinity|undefined)\b/.test(document.body.innerText),
    outside: [...document.querySelectorAll('.bench-drawing text')]
      .filter((n) => {
        const box = n.getBoundingClientRect(),
          svg = n.ownerSVGElement.getBoundingClientRect();
        return box.left < svg.left - 1 || box.right > svg.right + 1 || box.bottom > svg.bottom + 1;
      })
      .map((n) => n.textContent),
  }));
  assert.deepEqual(r, { overflow: false, overlap: false, math: 0, bad: false, outside: [] });
}
const setSize = (width, height) => page.setViewportSize({ width, height });
async function snap(name) {
  await page.evaluate(async () => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    await document.fonts.ready;
  });
  await page.waitForTimeout(180);
  await inspect();
  await page.screenshot({ path: dir + name + '.png', animations: 'disabled' });
}
async function presets() {
  const menu = find('studio-preset-select');
  const opts = await menu
    .locator('option')
    .evaluateAll((o) => o.filter((x) => x.value).map((x) => x.value));
  assert.ok(opts.length);
  for (const value of opts) {
    await menu.selectOption({ value });
    await page.locator('.bench-drawing:visible').first().waitFor();
    await inspect();
  }
  await click('studio-reset-button');
  return opts;
}
const previous = [
  'heat-exchanger',
  'fluid-mechanics',
  'reaction-engineering',
  'distillation',
  'thermodynamics',
  'process-control',
];
const newLabs = ['electrochemistry', 'catalysis', 'adsorption', 'balances'];
const expectedInDrawing = {
  'electrochemistry-a': '9.328 mol/h',
  'electrochemistry-b': '2.061 V',
  'catalysis-a': '1 mol/(kg s)',
  'catalysis-b': '0.806',
  'adsorption-a': '25 mg/L',
  'adsorption-b': '75 min',
  'balances-a': '66.67 kg/h',
  'balances-b': '60 °C',
};
const firstExpansion = [
  'evaporation',
  'humidification',
  'crystallization',
  'extraction',
  'mass-transfer',
  'fluid-solid',
  'filtration',
  'drying',
];
const go = async (id) => {
  await page.goto(base + id);
  await find('workbench-' + id).waitFor();
  await page.locator('.bench-drawing').first().waitFor();
};
try {
  await setSize(1440, 1000);
  await page.goto(base + 'landing');
  await find('launch-lab-drying').waitFor();
  assert.equal(await page.locator('[data-testid^="landing-lab-card-"]').count(), 18);
  await page.goto(base + 'directory');
  await find('directory-filter-systems').waitFor();
  assert.equal(await page.locator('[data-testid^="directory-card-"]').count(), 18);
  await click('directory-filter-systems');
  await page
    .locator('[data-testid="directory-card-heat-exchanger"]')
    .waitFor({ state: 'detached' });
  assert.equal(await page.locator('[data-testid^="directory-card-"]').count(), 2);
  await click('directory-launch-balances');
  await find('workbench-balances').waitFor();
  await click('studio-lab-switcher');
  assert.equal(await page.getByRole('menuitem').filter({ hasNotText: 'Directory' }).count(), 18);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+k');
  await page.getByText('16 · Heterogeneous Catalysis', { exact: true }).first().click();
  await find('workbench-catalysis').waitFor();
  for (const id of newLabs) {
    for (const mode of ['a', 'b']) {
      const name = id + '-' + mode;
      console.log(name);
      await setSize(1440, 1000);
      await go(id);
      if (mode === 'b') await button(/^B ·/);
      if (id === 'balances') {
        const tags = page.getByRole('group', { name: 'Inspect flowsheet' }).getByRole('button');
        assert.equal(await tags.count(), mode === 'a' ? 14 : 6);
        for (const tag of await tags.all()) {
          await tag.click();
          assert.equal(await tag.getAttribute('aria-pressed'), 'true');
          assert.ok(
            (await page.locator('[aria-label="Inspect flowsheet"] + p').innerText()).includes(
              await tag.getAttribute('aria-label'),
            ),
          );
        }
        await tags.first().click();
        const drawing = page.locator('.bench-drawing:visible');
        await drawing.getByText(mode === 'a' ? 'M2' : 'E1', { exact: true }).click();
        assert.equal(await tags.last().getAttribute('aria-pressed'), 'true');
        await drawing
          .locator('text')
          .filter({ hasText: mode === 'a' ? /^S9 · [0-9]/ : /^S4 · [0-9]/ })
          .click();
        assert.equal(await tags.nth(mode === 'a' ? 8 : 3).getAttribute('aria-pressed'), 'true');
        await tags.first().click();
      }
      const rail = page.locator('#bench-parameters input[type=number]');
      const values = () => rail.evaluateAll((ns) => ns.map((n) => n.value));
      const initial = await values();
      assert.ok(initial.length >= 4);
      const baseline = await page.locator('.bench-readings').innerText();
      await snap(mode === 'a' ? id : name);
      const probe = page.locator('.bench-inspect input'),
        read = page.locator('.bench-inspect output');
      const prev = await read.innerText(),
        svg = page.locator('.bench-drawing'),
        before = await svg.innerHTML();
      await probe.press('Home');
      assert.notEqual(await read.innerText(), prev);
      assert.notEqual(await svg.innerHTML(), before);
      await click('studio-reset-button');
      assert.equal(await read.innerText(), prev);
      await button('Enlarge apparatus');
      await button('Fit apparatus');
      const choices = await presets();
      if (id === 'adsorption' && mode === 'a') {
        const law = page.getByLabel('Equilibrium model');
        await law.selectOption('1');
        await page
          .getByText('Freundlich', { exact: true })
          .filter({ visible: true })
          .first()
          .waitFor();
        await click('studio-reset-button');
      }
      assert.deepEqual(await values(), initial);
      await rail.first().fill('-1');
      await page.locator('[role=alert]').filter({ hasText: /must/ }).first().waitFor();
      assert.ok(await find('studio-save-run').isDisabled());
      await click('studio-reset-button');
      await click('studio-save-run');
      await find('studio-preset-select').selectOption({ index: 2 });
      await click('studio-save-run');
      await click('stage-tab-analyze');
      await button('Load #1');
      assert.deepEqual(await values(), initial);
      await page.locator('#study-calculation summary').click();
      assert.ok((await page.locator('#study-calculation .katex').count()) >= 3);
      const plot = page.locator('.study-plot').first();
      const slider = plot.locator('input');
      const last = await slider.inputValue();
      await slider.press(+last ? 'Home' : 'End');
      assert.notEqual(await slider.inputValue(), last);
      await plot.locator('.study-plane svg').hover();
      await page.getByRole('tooltip').first().waitFor();
      await page.mouse.move(0, 0);
      await click('stage-tab-learn');
      const trial = find('trial-input'),
        original = await trial.inputValue();
      await trial.press('ArrowRight');
      assert.notEqual(original, await trial.inputValue());
      await button('Revert');
      assert.equal(original, await trial.inputValue());
      await trial.press('ArrowRight');
      await button('Apply & analyze');
      assert.notDeepEqual(await values(), initial);
      await click('studio-reset-button');
      await click('stage-tab-learn');
      for (const section of ['Equations', 'Practice', 'Sources', 'Worked example']) {
        await button(section);
        await inspect();
      }
      const expected = await page.locator('.study-metrics:visible').first().innerText();
      await click('load-worked');
      assert.ok(await page.locator('#stage-panel-analyze').isVisible());
      const example = await page.locator('.study-metrics').first().innerText();
      assert.equal(example, expected);
      await click('stage-tab-simulate');
      assert.ok(example.includes(expectedInDrawing[name]), example);
      assert.ok(
        (await svg.locator('text').allTextContents()).some((t) =>
          t.includes(expectedInDrawing[name]),
        ),
      );
      await click('studio-reset-button');
      assert.equal(await page.locator('.bench-readings').innerText(), baseline);
      for (const action of ['studio-export-csv', 'viz-export-svg', 'viz-export-png']) {
        const [d] = await Promise.all([page.waitForEvent('download'), click(action)]);
        const bytes = readFileSync(await d.path());
        if (action.endsWith('csv')) {
          assert.match(bytes.toString(), /Run 1,Run 2/);
          assert.match(bytes.toString(), /Apparatus samples/);
          assert.match(bytes.toString(), /Balance check/);
          if (id === 'electrochemistry') assert.match(bytes.toString(), /DC · HHV/);
          if (id === 'balances')
            assert.match(bytes.toString(), mode === 'a' ? /S9 Product/ : /S4 Outlet/);
        }
        if (action.endsWith('svg')) {
          assert.doesNotMatch(bytes.toString(), /var\(--|NaN/);
          assert.ok(
            await page.evaluate(
              (xml) =>
                !new DOMParser().parseFromString(xml, 'image/svg+xml').querySelector('parsererror'),
              bytes.toString(),
            ),
          );
        }
        if (action.endsWith('png')) assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
      }
      await find('save-run-toast').waitFor({ state: 'hidden' });
      await click('stage-tab-analyze');
      await snap(name + '-analysis');
      await page.locator('#study-calculation summary').click();
      await page.locator('#study-calculation').screenshot({ path: dir + name + '-trace.png' });
      await click('theme-toggle-button');
      await page.locator('html.dark').waitFor({ state: 'attached' });
      await click('stage-tab-learn');
      await button('Explore');
      await snap(name + '-learn');
      await setSize(390, 844);
      await snap(name + '-mobile-learn');
      await click('stage-tab-simulate');
      await snap(name + '-mobile');
      await button('Adjust parameters');
      await inspect();
      await button('Return to apparatus');
      await click('theme-toggle-button');
      await setSize(360, 800);
      await click('stage-tab-analyze');
      await snap(name + '-mobile-analysis');
      await click('stage-tab-learn');
      await button('Equations');
      await inspect();
      await button('Worked example');
      await setSize(430, 932);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForTimeout(100);
      await inspect();
      await page.screenshot({
        path: dir + name + '-worked.png',
        fullPage: true,
        animations: 'disabled',
      });
      await click('stage-tab-simulate');
      for (const w of [320, 768, 1024]) {
        await setSize(w, 850);
        await page.waitForTimeout(100);
        await inspect();
      }
      reports.push({
        name,
        choices,
        example,
        matchedDrawing: expectedInDrawing[name],
        downloads: ['CSV', 'SVG', 'PNG'],
        checks: [
          'probe',
          'invalid input',
          'reset',
          'two saved runs',
          'plot cursor',
          'trial',
          'worked reload',
          'mobile',
          'dark theme',
          ...(id === 'balances' ? ['flowsheet tags and SVG'] : []),
        ],
      });
    }
  }
  await setSize(1440, 1000);
  for (const id of firstExpansion) {
    await go(id);
    for (const mode of ['a', 'b']) {
      if (mode === 'b') await button(/^B ·/);
      reports.push({ name: id + '-' + mode, choices: await presets() });
      await click('stage-tab-analyze');
      await inspect();
      await click('stage-tab-learn');
      await inspect();
      await click('stage-tab-simulate');
    }
  }
  for (const id of previous) {
    console.log(id);
    await go(id);
    reports.push({ name: id, choices: await presets() });
    if (id === 'thermodynamics') {
      await page.locator('button:visible').filter({ hasText: 'Binary VLE' }).first().click();
      reports.push({ name: 'flash', choices: await presets() });
    }
    await click('stage-tab-analyze');
    await inspect();
    await click('stage-tab-learn');
    await inspect();
  }
  await page.goto(new URL('index.html', import.meta.url).href);
  for (const tab of ['Simulate', 'Analyze', 'Learn & Theory', 'Solutions']) {
    await button(tab);
    assert.equal(await page.locator('img').count(), 16);
    await page.locator('img').evaluateAll((imgs) =>
      Promise.all(
        imgs.map((img) => {
          img.loading = 'eager';
          return img.decode();
        }),
      ),
    );
  }
  assert.deepEqual(errors, []);
  assert.equal(reports.length, 31);
  assert.equal(
    reports.reduce((a, r) => a + r.choices.length, 0),
    142,
  );
  console.log(
    'Checked',
    reports.reduce((a, r) => a + r.choices.length, 0),
    'presets',
  );
  writeFileSync(
    dir + 'verification.json',
    JSON.stringify({ browser: browser.version(), reports, errors }, null, 2),
  );
} finally {
  await browser.close();
}
