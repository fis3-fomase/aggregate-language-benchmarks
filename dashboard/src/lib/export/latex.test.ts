import { describe, expect, it } from 'vitest';
import { fixtureContext } from '../../test/context';
import { compareTargets } from '../compare';
import { getMetric, type MetricId } from '../metrics';
import { comparisonToLatex, escapeLatex } from './latex';

const { catalogue, index, point, allTargets } = fixtureContext();

function latex(metric: MetricId, baselineId: string | null = null): string {
  const at = point('gradient');
  const comparison = compareTargets({
    index,
    catalogue,
    pointKey: at.key,
    metric,
    targetIds: allTargets,
    baselineId,
  });
  return comparisonToLatex({ comparison, metric: getMetric(metric), point: at });
}

describe('escapeLatex', () => {
  it('escapes special characters and typesets unit symbols', () => {
    expect(escapeLatex('C++ & co_1 50% #2 {x} ~^\\')).toBe(
      'C++ \\& co\\_1 50\\% \\#2 \\{x\\} \\textasciitilde{}\\textasciicircum{}\\textbackslash{}',
    );
    expect(escapeLatex('3 µs, 2×')).toBe('3 \\textmu{}s, 2$\\times$');
  });
});

describe('comparisonToLatex', () => {
  const table = latex('wall');

  it('produces a booktabs table with a caption and label', () => {
    expect(table).toContain('\\toprule');
    expect(table).toContain('\\midrule');
    expect(table).toContain('\\bottomrule');
    expect(table).toContain('\\label{tab:aggbench-wall-gradient}');
    expect(table).toMatch(/\\caption\{Wall time \(ns \/ node-round\) on gradient, N=128, k=8/);
  });

  it('prints values in one unit per column, best first, with quartiles and slowdown', () => {
    expect(table).toContain('Median (\\textmu{}s) & IQR (\\textmu{}s) & Slowdown');
    const rows = table.split('\n').filter((l) => l.includes('$\\times$ \\\\'));
    expect(rows[0]).toMatch(/^\s*FCPP & C\+\+17 GCC -O3 & 0\.831 & /);
    expect(rows[0]).toContain('& 1$\\times$ \\\\');
  });

  it('keeps targets without a value, with the reason', () => {
    expect(table).toContain(
      'Phyelds & MicroPython Unix & \\multicolumn{3}{l}{n/a: no measurement at this point} \\\\',
    );
  });

  it('omits the quartile column for scalar metrics', () => {
    expect(latex('rss')).toContain('Median (MiB) & Slowdown');
  });

  it('names the baseline of the slowdown', () => {
    expect(latex('wall', 'collektive/js-node')).toContain(
      'relative to Collektive (Kotlin/JS Node 22)',
    );
  });
});
