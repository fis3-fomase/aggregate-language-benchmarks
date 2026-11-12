/**
 * Screenshots every view at desktop and mobile widths, in light and dark mode, from a page with
 * results embedded the way the orchestrator embeds them. Fails on any console or page error.
 * Needs no network: Chromium must already be installed (PLAYWRIGHT_BROWSERS_PATH).
 *
 *   npm run build && node scripts/screenshots.ts <results.jsonl> <output-dir>
 */
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { embedFiles } from './embed-data.ts';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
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
  const browser = await chromium.launch();
  const problems: string[] = [];
  let shots = 0;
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
      await tab.goto(url);
      const tabs = tab.getByRole('navigation', { name: 'Views' }).getByRole('button');
      for (const label of await tabs.allTextContents()) {
        await tabs.getByText(label, { exact: true }).click();
        await tab.waitForTimeout(SETTLE_MS);
        const file = resolve(outDir, `${slug(label)}-${viewport.name}-${colorScheme}.png`);
        await tab.screenshot({ path: file, fullPage: true });
        shots += 1;
      }
      await context.close();
    }
  }
  await browser.close();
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
