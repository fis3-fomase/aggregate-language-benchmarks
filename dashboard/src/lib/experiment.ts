/** Experiment points (axis × benchmark × params × topology) and the variable an axis sweeps. */
import type { Experiment } from './record';

const AXIS_LABELS: Readonly<Record<string, string>> = {
  workloads: 'Canonical workloads',
  neighborhood_degree: 'Neighborhood degree',
  network_nodes: 'Network size',
  call_depth: 'Call depth',
  comm_width: 'Communication width',
  domain_branch: 'Domain branching',
  vector_payload: 'Vector payload',
};

const PARAM_LABELS: Readonly<Record<string, string>> = {
  depth: 'Call depth D',
  width: 'Exchange width W',
  branches: 'Domain branches B',
  payload_len: 'Payload length P (floats)',
};

export interface AxisVariable {
  readonly id: string;
  readonly label: string;
  readonly valueOf: (experiment: Experiment) => number;
}

const TOPOLOGY_VARIABLES: readonly AxisVariable[] = [
  { id: 'topology:nodes', label: 'Network size N', valueOf: (e) => e.topology.nodes },
  {
    id: 'topology:degree',
    label: 'Neighborhood degree k',
    valueOf: (e) => e.topology.nominal_degree,
  },
];

const humanize = (identifier: string): string => identifier.replaceAll('_', ' ');

export const axisLabel = (axis: string): string => AXIS_LABELS[axis] ?? humanize(axis);

function sortedParams(experiment: Experiment): [string, number][] {
  return Object.entries(experiment.params).sort(([a], [b]) => a.localeCompare(b));
}

/** Stable identity of an experiment point. */
export function pointKey(experiment: Experiment): string {
  const params = sortedParams(experiment)
    .map(([name, value]) => `${name}=${value}`)
    .join(',');
  return [experiment.axis, experiment.benchmark, params, experiment.topology.id].join('|');
}

/** Short human label, e.g. `call_depth · depth=16 · N=64, k=8`. */
export function pointLabel(experiment: Experiment): string {
  const { nodes, nominal_degree } = experiment.topology;
  const params = sortedParams(experiment).map(([name, value]) => `${name}=${value}`);
  return [experiment.benchmark, ...params, `N=${nodes}, k=${nominal_degree}`].join(' · ');
}

function paramVariable(name: string): AxisVariable {
  return {
    id: `param:${name}`,
    label: PARAM_LABELS[name] ?? humanize(name),
    valueOf: (e) => e.params[name] ?? Number.NaN,
  };
}

/** The numeric variable that varies across `points`, or null when none does. */
export function axisVariable(points: readonly Experiment[]): AxisVariable | null {
  const paramNames = [...new Set(points.flatMap((p) => Object.keys(p.params)))].sort();
  const candidates = [...paramNames.map(paramVariable), ...TOPOLOGY_VARIABLES];
  return candidates.find((variable) => new Set(points.map(variable.valueOf)).size > 1) ?? null;
}
