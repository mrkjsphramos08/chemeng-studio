import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const GLOBALS_CSS_PATH = path.join(ROOT, 'app', 'globals.css');
const COMPONENTS_DIR = path.join(ROOT, 'components');

/** Next.js font CSS variables injected on <html> via app/layout.tsx */
const LAYOUT_DEFINED_VARS = new Set(['--font-sans', '--font-mono']);

function walkTsxFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsxFiles(fullPath));
    } else if (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts')) {
      results.push(fullPath);
    }
  }
  return results;
}

function extractCssCustomProperties(css: string): Set<string> {
  const props = new Set<string>(LAYOUT_DEFINED_VARS);
  for (const match of css.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    props.add(match[1]);
  }
  return props;
}

function extractBlockVars(css: string, selectorRegex: RegExp): Set<string> {
  const vars = new Set<string>();
  const match = css.match(selectorRegex);
  if (!match) return vars;
  const blockBody = match[1];
  for (const m of blockBody.matchAll(/(--[a-zA-Z0-9_-]+)\s*:/g)) {
    vars.add(m[1]);
  }
  return vars;
}

function parseHexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function stripComments(source: string): string {
  // Preserve line breaks while blanking /* ... */ and // ... comments
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

test('All CSS var(--...) tokens referenced in components/ are defined in app/globals.css', () => {
  const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');
  const definedVars = extractCssCustomProperties(css);
  const files = walkTsxFiles(COMPONENTS_DIR);

  const missingUsages: string[] = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file);
    const cleaned = stripComments(fs.readFileSync(file, 'utf8'));
    const lines = cleaned.split('\n');
    lines.forEach((line, idx) => {
      for (const match of line.matchAll(/var\(\s*(--[a-zA-Z0-9_-]+)/g)) {
        const varName = match[1];
        if (!definedVars.has(varName)) {
          missingUsages.push(`${rel}:${idx + 1} references undefined CSS variable ${varName}`);
        }
      }
    });
  }

  assert.deepEqual(
    missingUsages,
    [],
    `Found undefined CSS custom properties in components:\n${missingUsages.join('\n')}`
  );
});

test('Canonical --svg-* and --chart-* tokens are defined in both :root and .dark', () => {
  const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');
  const rootVars = extractBlockVars(css, /:root\s*\{([\s\S]*?)\n  \}/);
  const darkVars = extractBlockVars(css, /\.dark\s*\{([\s\S]*?)\n  \}/);

  const requiredBothThemes = [
    '--svg-bg',
    '--svg-surface',
    '--svg-surface-alt',
    '--svg-stroke',
    '--svg-stroke-subtle',
    '--svg-text',
    '--svg-text-muted',
    '--svg-grid',
    '--svg-grid-dot',
    '--svg-callout-bg',
    '--svg-callout-border',
    '--chart-grid',
    '--chart-axis',
    '--chart-axis-line',
    '--chart-tooltip-bg',
    '--chart-tooltip-border',
    '--chart-tooltip-text',
    '--lab-accent',
    '--lab-accent-foreground',
  ];

  for (const token of requiredBothThemes) {
    assert.ok(rootVars.has(token), `Missing ${token} in :root`);
    assert.ok(darkVars.has(token), `Missing ${token} in .dark`);
  }
});

test('All 6 discipline lab accent pairs achieve WCAG AA (>= 4.5:1) contrast in Light and Dark modes', () => {
  const css = fs.readFileSync(GLOBALS_CSS_PATH, 'utf8');
  const labs = [
    'heat-exchanger',
    'fluid-mechanics',
    'reaction-engineering',
    'distillation',
    'thermodynamics',
    'process-control',
  ];

  for (const lab of labs) {
    const lightBlock = css.match(
      new RegExp(`(?<!\\.dark )\\[data-lab-accent="${lab}"\\]\\s*\\{([\\s\\S]*?)\\}`)
    );
    const darkBlock = css.match(
      new RegExp(`\\.dark \\[data-lab-accent="${lab}"\\]\\s*\\{([\\s\\S]*?)\\}`)
    );

    assert.ok(lightBlock, `Missing light accent block for ${lab}`);
    assert.ok(darkBlock, `Missing dark accent block for ${lab}`);

    for (const [mode, block] of [
      ['light', lightBlock[1]],
      ['dark', darkBlock[1]],
    ] as const) {
      const bg = block.match(/--lab-accent:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
      const fg = block.match(/--lab-accent-foreground:\s*(#[0-9a-fA-F]{3,6})/)?.[1];
      assert.ok(bg && fg, `Missing hex --lab-accent / --lab-accent-foreground for ${lab} (${mode})`);
      const ratio = contrastRatio(bg, fg);
      assert.ok(
        ratio >= 4.5,
        `${lab} (${mode}) contrast ratio between ${bg} and ${fg} is ${ratio.toFixed(2)}:1 (< 4.5:1 WCAG AA)`
      );
    }
  }
});
