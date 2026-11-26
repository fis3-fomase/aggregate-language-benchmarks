/** LaTeX (booktabs) export of the current Compare selection. */
import type { Comparison, CompareRow } from '../compare';
import type { MetricDefinition } from '../metrics';
import type { PointInfo } from '../points';
import { profileLabel } from '../targets';
import { commonScale, formatInScale, formatRatio, type UnitScale } from '../units';

const LATEX_REPLACEMENTS: Readonly<Record<string, string>> = {
  '\\': '\\textbackslash{}',
  '&': '\\&',
  '%': '\\%',
  $: '\\$',
  '#': '\\#',
  _: '\\_',
  '{': '\\{',
  '}': '\\}',
  '~': '\\textasciitilde{}',
  '^': '\\textasciicircum{}',
  µ: '\\textmu{}',
  '×': '$\\times$',
};

const SPECIAL = /[\\&%$#_{}~^µ×]/g;
const NO_VALUE = '--';
const INDENT = '    ';

export function escapeLatex(text: string): string {
  return text.replace(SPECIAL, (c) => LATEX_REPLACEMENTS[c] ?? c);
}

export interface LatexInput {
  readonly comparison: Comparison;
  readonly metric: MetricDefinition;
  readonly point: PointInfo;
}

const labelPart = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

function valueCells(row: CompareRow, scale: UnitScale, withSpread: boolean): string[] {
  const { reading } = row;
  if (reading.kind === 'missing') {
    const span = withSpread ? 3 : 2;
    return [`\\multicolumn{${span}}{l}{n/a: ${escapeLatex(reading.reason)}}`];
  }
  const spread = reading.spread
    ? `${formatInScale(reading.spread.q1, scale)}--${formatInScale(reading.spread.q3, scale)}`
    : NO_VALUE;
  const ratio = row.vsBaseline === null ? NO_VALUE : escapeLatex(formatRatio(row.vsBaseline));
  return [formatInScale(reading.value, scale), ...(withSpread ? [spread] : []), ratio];
}

export function comparisonToLatex({ comparison, metric, point }: LatexInput): string {
  const values = comparison.rows.flatMap((r) =>
    r.reading.kind === 'value' ? [r.reading.value] : [],
  );
  const scale = commonScale(values, metric.unit);
  const withSpread = comparison.rows.some((r) => r.reading.kind === 'value' && r.reading.spread);
  const unit = scale.symbol === '' ? '' : ` (${escapeLatex(scale.symbol)})`;
  const withProfile = comparison.rows.some((r) => r.target.profile !== null);
  const labels = ['Language', 'Runtime', ...(withProfile ? ['Profile'] : [])];
  const header = [...labels, `Median${unit}`, ...(withSpread ? [`IQR${unit}`] : []), 'Slowdown'];
  const baseline = comparison.baseline?.target.displayName ?? 'the best target';
  const caption =
    `${metric.label} (${metric.unitLabel}) on ${point.label.replaceAll(' · ', ', ')}: ` +
    `median over repetitions${withSpread ? ', interquartile range' : ''} and slowdown relative to ${baseline}.`;
  const profileCell = (row: CompareRow): string[] => {
    if (!withProfile) return [];
    return [row.target.profile ? escapeLatex(profileLabel(row.target.profile)) : NO_VALUE];
  };
  const body = comparison.rows.map((row) =>
    [
      escapeLatex(row.target.languageName),
      escapeLatex(row.target.runtimeName),
      ...profileCell(row),
      ...valueCells(row, scale, withSpread),
    ].join(' & '),
  );
  return [
    '% Requires \\usepackage{booktabs}',
    '\\begin{table}[t]',
    '  \\centering',
    `  \\caption{${escapeLatex(caption)}}`,
    `  \\label{tab:aggbench-${metric.id}-${labelPart(point.experiment.benchmark)}}`,
    `  \\begin{tabular}{${'l'.repeat(labels.length)}${'r'.repeat(header.length - labels.length)}}`,
    `${INDENT}\\toprule`,
    `${INDENT}${header.join(' & ')} \\\\`,
    `${INDENT}\\midrule`,
    ...body.map((line) => `${INDENT}${line} \\\\`),
    `${INDENT}\\bottomrule`,
    '  \\end{tabular}',
    '\\end{table}',
    '',
  ].join('\n');
}
