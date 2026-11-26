# Results dashboard

Interactive, single-file HTML report of the benchmark results: Svelte 5 + TypeScript (strict) +
Observable Plot, built by Vite into one self-contained `dist/index.html` that works from `file://`.

## Scripts

| Command                                    | What it does                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| `npm ci`                                   | Install the locked dependencies.                                            |
| `npm run dev`                              | Dev server with hot reload (load `.jsonl` files from the page).             |
| `npm run build`                            | Build `dist/index.html` (everything inlined, no external requests).         |
| `npm test`                                 | Unit tests of the data layer (Vitest).                                      |
| `npm run check`                            | `svelte-check` (app) and `tsc` (scripts, config).                           |
| `npm run lint` / `npm run format`          | ESLint + Prettier check / rewrite.                                          |
| `npm run verify`                           | lint, check and test: what must pass before every commit.                   |
| `npm run embed -- <page> <out> <jsonl>...` | Inject results into a built page exactly as the orchestrator does.          |
| `npm run screenshots -- <jsonl> <dir>`     | Screenshot every view and empty state (desktop/tablet/mobile × light/dark). |

`screenshots` needs no network but needs a Chromium for Playwright, downloaded once with
`PLAYWRIGHT_BROWSERS_PATH=<dir> npx playwright install chromium-headless-shell`; run the script with
the same `PLAYWRIGHT_BROWSERS_PATH`. Alternatively, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an
existing Chromium executable. It fails on console or page errors, external requests, and page-level
horizontal overflow; wide charts and tables scroll inside their cards.

To regenerate a report with the current dashboard design, run from the repository root:

```bash
npm --prefix dashboard run build
uv run --project orchestrator aggbench report results/full-<timestamp>.jsonl -o results/full-<timestamp>
```

Open `results/full-<timestamp>/dashboard.html` directly in a browser. This uses the existing
measurements and does not rerun the benchmarks.

## Data-loading contract

The built page contains exactly one element

```html
<script type="application/json" id="aggbench-data">
  []
</script>
```

To publish results, the orchestrator replaces the element's text (`[]`) with a JSON array of
measurement records (schema v2 or v3, `spec/schemas/measurement-record.schema.json`, i.e. the lines of the
`.jsonl` files), serialised with every `</` written as `<\/` so that no string can close the element.
Nothing else in the page changes. `src/lib/embed.ts` (`injectRecords`) is the reference
implementation and `scripts/embed-data.ts` uses it.

The page also loads `.jsonl` files (or JSON arrays) chosen with **Load .jsonl…** or dropped anywhere on
the page; several files merge. The **Runs** panel lists the loaded runs with their source, lets you
switch runs on and off, remove one or clear everything. When several active runs measured the same
target in the same profile at the same experiment point, the newest measurement is used and the panel
says how many were hidden. Lines that fail validation are skipped and listed with file and line number.

## Performance profiles

Schema 3 records name the performance profile a target was measured in (`target.profile`, `null`
for languages without profiles; schema 2 records predate profiles and read as `null`). Each measured
configuration is a **series**: the target id (`collektive/jvm`) for the default profile or no
profile, `<target>@<profile>` (`collektive/jvm@low-memory-fast`) for any other profile. The default
profile thus keeps the id, the URLs and the baselines of the measurements that predate profiles, and
a newer run in the default profile supersedes them. Names show the profile, the default one marked
`(default)`. A mode the profile leaves out (`modes`) reads
`n/a — not applicable to the <profile> profile (<modes> only)`.

## Views

- **Compare**: one benchmark, experiment point and metric across the chosen targets; ranked bars or
  dots with interquartile whiskers, value and slowdown per row, baseline selector (best target or any target),
  values or slowdown on the axis, table twin.
- **Overview**: headline numbers, speed vs. consumption scatter with a highlighted Pareto frontier
  and a frontier-only filter, printed values for optimal targets, geometric-mean ranking, and an
  expandable target × workload heatmap (median and slowdown in every cell, colour = slowdown vs.
  best on a log scale). The scatter also has a table of every target's values and frontier status.
- **Scaling**: metric along the variable an axis sweeps, one line per target; log/linear on both
  axes, legend toggles series, one language at a time by default. The language selector can show all
  languages as small multiples on a shared y scale, or the layout can show every target on one chart.
- **Platforms**: per language, its backends side by side: cold vs. warm dumbbell on a shared time axis
  and a metric × backend table.
- **Profiles**: for one language measured in several profiles, whatever the target selection: the
  profiles of each backend ranked at one point with their ratio to the backend's default profile, a
  line chart of every profile of one backend along a sweep (call depth by default), and a heatmap of
  the ratio to the default profile per backend × profile over the points of that sweep or the
  canonical workloads (diverging scale centred on 1×, blue better, red worse, log scale).
- **Memory & communication**: RSS, allocation, retained memory, packet and delivered bytes, export
  entries; packet size vs. call depth and vs. payload length.
- **Data**: searchable, sortable table of every measurement; CSV download; LaTeX (booktabs) table of
  the current Compare selection.

The target selection (per target, per language, presets such as JVM, native or the fastest backend
per language), the active runs and every view setting live in the URL hash, so a link reproduces
the view. By default every target is selected in its default profile, so languages are compared as
before profiles existed; the picker lists the profiles of each backend under it, and **Default
profiles** / **All profiles** switch the selected targets between their default profile and every
profile. Presets select targets in their default profile.

## Architecture

```
src/lib/        pure TypeScript, test-first, no DOM: the data layer
  record.ts       schema v2 and v3 validation (valibot); tests check it requires what the JSON schema requires
  load.ts         JSONL / embedded-array parsing with per-line issues
  embed.ts        the injection contract above
  dataset.ts      merging runs, sources, newest-measurement-wins
  experiment.ts   experiment points and the variable each axis sweeps
  targets.ts      catalogue of targets, profiles and series ids
  points.ts       index of records by point and series
  metrics.ts      metric catalogue: accessor, unit, direction, reason when missing
  units.ts        formatting, common column units, round log-scale ticks
  stats.ts        geometric mean, slowdown, Pareto frontier
  compare.ts, matrix.ts, scaling.ts, platforms.ts, profiles.ts, pareto.ts, kpis.ts   one view model per view
  selection.ts    presets and toggles; urlState.ts  hash codec
  palette.ts, series.ts, heat.ts, scale.ts   colour tokens, series identity, scale choice
  export/         CSV and LaTeX
src/charts/     Observable Plot builders (data in, SVG out) and SVG/PNG export
src/components/ thin Svelte components (cards, legend, pickers, panels)
src/views/      one component per view, wiring stores to view models and charts
src/state/      runes stores: loaded data and URL state, theme
scripts/        embed-data.ts, screenshots.ts (Node, run directly with type stripping)
```

## Legibility rules

- **Missing values are shown, never dropped.** A `null` field reads
  `n/a — not measurable on <runtime>`, a failed mode `n/a — timing failed: <error>`, an absent
  record `n/a — no measurement at this point`, in charts, tables, CSV (`NA`) and LaTeX.
- **Bars start at zero on a linear scale.** Ranked charts also offer dots, with automatic log
  scales for wide ranges (max/min ≥ 20, symlog when zeros are present). Choosing Log in Compare
  switches to dots; choosing Bars switches back to linear. Ticks fall on round values of the unit
  (1 µs, 10 µs; 1 KiB, 10 KiB).
- **Identity is hue × shape × dash**: hue by language from a colour-blind-checked palette (fixed
  order, never regenerated), marker by backend, dash by performance profile in languages measured in
  several profiles (by backend otherwise), hollow markers for profiles other than the default one;
  styles never change when the selection changes.
- **Legends are HTML** and wrap; line-chart legends toggle series. Rows of ranked charts are
  labelled directly, so they need no colour legend.
- **Labels are measured, not truncated**; 13 px chart text; tooltips on every mark; values never
  depend on hovering (printed in the chart, in a table twin, or both); light and dark themes follow the system or the header toggle; narrow screens move
  values under row labels and let wide heatmaps scroll inside their card.
- Every chart exports to SVG or PNG with its title and legend.
