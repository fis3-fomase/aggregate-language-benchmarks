/**
 * Screenshots every view and the empty state at desktop, tablet and mobile widths, in light and
 * dark mode. Embeds results the way the orchestrator does. Fails on console/page errors, external
 * requests or page-level horizontal overflow.
 * Needs no network: Chromium must already be installed (PLAYWRIGHT_BROWSERS_PATH).
 *
 *   npm run build && node scripts/screenshots.ts <results.jsonl> <output-dir>
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from 'playwright';
import { embedFiles } from './embed-data.ts';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 1024, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;
const SCHEMES = ['light', 'dark'] as const;
const SETTLE_MS = 300;

const slug = (label: string): string => label.toLowerCase().replace(/[^a-z0-9]+/g, '-');

async function main(results: string, outDir: string): Promise<void> {
  mkdirSync(outDir, { recursive: true });
  const page = resolve(outDir, 'index.html');
  embedFiles(resolve('dist/index.html'), page, [results]);
  const url = pathToFileURL(page).href;
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  const problems: string[] = [];
  let shots = 0;
  async function capture(tab: Page, name: string): Promise<void> {
    await tab.waitForTimeout(SETTLE_MS);
    const overflows = await tab.evaluate<boolean>(
      'document.documentElement.scrollWidth > window.innerWidth',
    );
    if (overflows) problems.push(`${name}: page overflows horizontally`);
    await tab.screenshot({ path: resolve(outDir, `${name}.png`), fullPage: true });
    shots += 1;
  }

  try {
    for (const viewport of VIEWPORTS) {
      for (const colorScheme of SCHEMES) {
        const context = await browser.newContext({ viewport, colorScheme, deviceScaleFactor: 1 });
        const tab = await context.newPage();
        tab.on(
          'console',
          (m) =>
            m.type() === 'error' && problems.push(`${viewport.name}/${colorScheme}: ${m.text()}`),
        );
        tab.on('pageerror', (e) => problems.push(`${viewport.name}/${colorScheme}: ${e.message}`));
        tab.on('request', (request) => {
          if (/^https?:/.test(request.url()))
            problems.push(`${viewport.name}/${colorScheme}: external request ${request.url()}`);
        });
        await tab.goto(pathToFileURL(resolve('dist/index.html')).href);
        await capture(tab, `empty-${viewport.name}-${colorScheme}`);
        await tab.goto(url);
        const tabs = tab.getByRole('navigation', { name: 'Views' }).getByRole('button');
        for (const label of await tabs.allTextContents()) {
          await tabs.getByText(label, { exact: true }).click();
          await capture(tab, `${slug(label)}-${viewport.name}-${colorScheme}`);
          if (label === 'Compare') {
            await tab.getByRole('button', { name: 'Dots', exact: true }).click();
            await capture(tab, `compare-dots-${viewport.name}-${colorScheme}`);
            await tab.getByRole('button', { name: 'Bars', exact: true }).click();
          }
          if (label === 'Overview') {
            await tab.getByRole('button', { name: 'Pareto frontier only', exact: true }).click();
            await capture(tab, `overview-frontier-${viewport.name}-${colorScheme}`);
            await tab
              .getByRole('group', { name: 'Show targets' })
              .getByRole('button', { name: 'All targets', exact: true })
              .click();
            await tab.getByText('Detailed workload matrix', { exact: true }).click();
            await capture(tab, `overview-matrix-${viewport.name}-${colorScheme}`);
          }
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log(`saved ${shots} screenshots to ${outDir}`);
}

const [results, outDir] = process.argv.slice(2);
if (!results || !outDir) {
  console.error('usage: node scripts/screenshots.ts <results.jsonl> <output-dir>');
  process.exit(2);
}
await main(results, outDir);
