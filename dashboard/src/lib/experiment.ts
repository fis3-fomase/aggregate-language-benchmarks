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

/** What stays fixed along a sweep: the other parameters and the network. */
export interface SweepContext {
  readonly key: string;
  /** E.g. `N=256, k=8`; empty when nothing else is set. */
  readonly label: string;
}

const NODES_VARIABLE = 'topology:nodes';
const DEGREE_VARIABLE = 'topology:degree';

const TOPOLOGY_VARIABLES: readonly AxisVariable[] = [
  { id: NODES_VARIABLE, label: 'Network size N', valueOf: (e) => e.topology.nodes },
  {
    id: DEGREE_VARIABLE,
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

/** The parameters and network of `experiment` that a sweep of `variable` keeps fixed. */
export function sweepContext(experiment: Experiment, variable: AxisVariable): SweepContext {
  const { kind, nodes, nominal_degree } = experiment.topology;
  const params = sortedParams(experiment)
    .filter(([name]) => variable.id !== paramVariable(name).id)
    .map(([name, value]) => `${name}=${value}`);
  const network = [
    variable.id === NODES_VARIABLE ? null : `N=${nodes}`,
    variable.id === DEGREE_VARIABLE ? null : `k=${nominal_degree}`,
  ].filter((part): part is string => part !== null);
  const parts = [...params, ...(network.length > 0 ? [network.join(', ')] : [])];
  return { key: [kind, ...parts].join('|'), label: parts.join(' · ') };
}

/** How many values `variable` takes in the longest sweep among `points`. */
function longestSweep(points: readonly Experiment[], variable: AxisVariable): number {
  const sweeps = Map.groupBy(points, (point) => sweepContext(point, variable).key);
  return Math.max(0, ...[...sweeps.values()].map((s) => new Set(s.map(variable.valueOf)).size));
}

/**
 * The numeric variable that varies across `points`, or null when none does. Suites may sweep an
 * axis on different networks (e.g. a smoke and a full run loaded together): the variable is the
 * one with the longest sweep, not just any value that differs between suites.
 */
export function axisVariable(points: readonly Experiment[]): AxisVariable | null {
  const paramNames = [...new Set(points.flatMap((p) => Object.keys(p.params)))].sort();
  const candidates = [...paramNames.map(paramVariable), ...TOPOLOGY_VARIABLES];
  const lengths = candidates.map((variable) => longestSweep(points, variable));
  const longest = Math.max(1, ...lengths);
  return longest > 1 ? (candidates[lengths.indexOf(longest)] ?? null) : null;
}
