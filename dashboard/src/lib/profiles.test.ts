import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { profileRecords } from '../test/fixtures';
import { workloadColumns } from './matrix';
import type { MetricId } from './metrics';
import { indexRecords } from './points';
import { profileMatrix, profiledBackends, rankProfiles, referenceProfile } from './profiles';
import { sweepColumns } from './scaling';
import { buildCatalogue, type LanguageInfo } from './targets';

const records = profileRecords();
const catalogue = buildCatalogue(records);
const index = indexRecords(records);
const collektive = catalogue.languages.find((l) => l.id === 'collektive') as LanguageInfo;
const gradient = index.pointsOf('gradient')[0]?.key ?? '';
const rank = (metric: MetricId) =>
  rankProfiles({ index, catalogue, language: collektive, metric, pointKey: gradient });
const depthColumns = sweepColumns(index, 'call_depth', 'call_depth');
const matrix = (metric: MetricId) =>
  profileMatrix({ index, catalogue, language: collektive, metric, columns: depthColumns });

describe('referenceProfile', () => {
  it('is the default profile unless another one is chosen', () => {
    expect(referenceProfile(collektive, 'wall', null)).toMatchObject({
      profile: { id: 'simulation' },
      replaced: null,
    });
    expect(referenceProfile(collektive, 'wall', 'low-memory-fast')?.profile.id).toBe(
      'low-memory-fast',
    );
  });

  it('stands in with the first profile measuring the metric when the chosen one does not', () => {
    expect(referenceProfile(collektive, 'packet', null)).toMatchObject({
      profile: { id: 'deployment-fast' },
      replaced: { id: 'simulation' },
    });
  });

  it('falls back to the default profile when the chosen one is unknown', () => {
    expect(referenceProfile(collektive, 'wall', 'turbo')?.profile.id).toBe('simulation');
  });
});

describe('rankProfiles', () => {
  it('ranks the profiles of each backend against its default profile', () => {
    const [jsNode, jvm] = rank('wall');
    expect([jsNode?.backend.id, jvm?.backend.id]).toEqual(['collektive/js-node', 'collektive/jvm']);
    expect(jvm?.reference?.id).toBe('collektive/jvm');
    expect(
      jvm?.comparison.rows.map((r) => [r.target.profile?.id, r.vsBaseline?.toFixed(2)]),
    ).toEqual([
      ['low-memory-fast', '0.80'],
      ['deployment-fast', '0.85'],
      ['simulation', '1.00'],
    ]);
  });

  it('gives no ratio when the default profile does not measure the metric', () => {
    const [, jvm] = rank('packet');
    expect(jvm?.comparison.baseline).toBeNull();
    expect(jvm?.comparison.rows.every((r) => r.vsBaseline === null)).toBe(true);
    expect(jvm?.comparison.rows.at(-1)?.reading).toEqual({
      kind: 'missing',
      reason: 'not applicable to the Simulation profile (timing and memory only)',
    });
  });
});

describe('a reference other than the default profile', () => {
  const deploymentFast = referenceProfile(collektive, 'packet', null)?.profile ?? null;

  it('gives the ratios of the ranking', () => {
    const [, jvm] = rankProfiles({
      index,
      catalogue,
      language: collektive,
      metric: 'packet',
      pointKey: gradient,
      reference: deploymentFast,
    });
    expect(jvm?.reference?.id).toBe('collektive/jvm@deployment-fast');
    expect(jvm?.comparison.baseline?.target.id).toBe('collektive/jvm@deployment-fast');
  });

  it('gives the ratios of the matrix', () => {
    const { rows } = profileMatrix({
      index,
      catalogue,
      language: collektive,
      metric: 'wall',
      columns: depthColumns,
      reference: deploymentFast,
    });
    const reference = rows.find((r) => r.target.id === 'collektive/jvm@deployment-fast');
    expect(reference?.cells.every((c) => c.vsReference === 1)).toBe(true);
    expect(rows.find((r) => r.target.id === 'collektive/jvm')?.cells[0]?.vsReference).not.toBe(1);
  });
});

describe('profileMatrix', () => {
  it('has a row per backend and profile, default first, and a column per point', () => {
    const { rows, columns } = matrix('wall');
    expect(columns.map((c) => c.label)).toEqual(['1', '4', '16']);
    expect(rows.map((r) => r.target.id)).toEqual([
      'collektive/js-node',
      'collektive/js-node@deployment-fast',
      'collektive/js-node@low-memory-fast',
      'collektive/jvm',
      'collektive/jvm@deployment-fast',
      'collektive/jvm@low-memory-fast',
    ]);
  });

  it('relates every cell to the default profile of the same backend', () => {
    const { rows, span } = matrix('wall');
    const lowMemory = rows.find((r) => r.target.id === 'collektive/jvm@low-memory-fast');
    const ratios = [406 / 555, 424 / 720, 496 / 1380];
    lowMemory?.cells.forEach((cell, i) => expect(cell.vsReference).toBeCloseTo(ratios[i] ?? 0));
    expect(lowMemory?.geomean).toBeCloseTo(Math.cbrt(ratios.reduce((a, b) => a * b, 1)));
    expect(rows[0]?.cells.every((c) => c.vsReference === 1)).toBe(true);
    expect(span).toBeCloseTo(1380 / 496);
  });

  it('keeps missing cells with their reason and leaves the mean undefined', () => {
    const failed = matrix('rss').rows.find(
      (r) => r.target.id === 'collektive/js-node@low-memory-fast',
    );
    expect(failed?.cells[2]?.reading).toEqual({
      kind: 'missing',
      reason: 'memory failed: runner exited with status 1',
    });
    expect(failed?.cells[2]?.vsReference).toBeNull();
    expect(failed?.geomean).toBeNull();
  });

  it('can span the canonical workloads instead of a sweep', () => {
    const { columns } = profileMatrix({
      index,
      catalogue,
      language: collektive,
      metric: 'wall',
      columns: workloadColumns(index),
    });
    expect(columns.map((c) => c.label)).toEqual(['noop', 'gradient']);
  });
});

describe('profiledBackends', () => {
  it('leaves out backends measured in a single profile', () => {
    const older = makeRecord({
      target: { id: 'collektive/native', display_name: 'Collektive (Kotlin/Native)' },
    });
    const mixed = buildCatalogue([...records, older]);
    const language = mixed.languages.find((l) => l.id === 'collektive') as LanguageInfo;
    expect(language.backends.map((b) => b.id)).toContain('collektive/native');
    expect(profiledBackends(language).map((b) => b.id)).toEqual([
      'collektive/js-node',
      'collektive/jvm',
    ]);
  });
});
