import { indexRecords, type PointInfo } from '../lib/points';
import { buildCatalogue } from '../lib/targets';
import { fixtureRecords } from './fixtures';

/** Catalogue and index of the fixture, as the views receive them. */
export function fixtureContext() {
  const records = fixtureRecords();
  const catalogue = buildCatalogue(records);
  const index = indexRecords(records);
  const point = (benchmark: string): PointInfo => {
    const [found] = index.pointsOf(benchmark);
    if (!found) throw new Error(`no ${benchmark} point`);
    return found;
  };
  return {
    records,
    catalogue,
    index,
    point,
    allTargets: new Set(catalogue.targets.map((t) => t.id)),
  };
}
