import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { THEMES } from './palette';
import { BACKEND_DASHES, BACKEND_SYMBOLS, seriesStyle } from './series';
import { buildCatalogue, type Catalogue, type TargetInfo } from './targets';

const ids = [
  'phyelds/cpython',
  'phyelds/micropython',
  'collektive/jvm',
  'scafi2/js-scala2',
  'scafi2/jvm-scala2',
];
const catalogue = buildCatalogue(ids.map((id) => makeRecord({ target: { id, display_name: id } })));
function info(from: Catalogue, id: string): TargetInfo {
  const target = from.byId.get(id);
  if (!target) throw new Error(`missing ${id}`);
  return target;
}
const style = (id: string, mode: 'light' | 'dark' = 'light') =>
  seriesStyle(info(catalogue, id), mode);

describe('seriesStyle', () => {
  it('colours by language using the categorical slots in order', () => {
    expect(style('phyelds/cpython').color).toBe(THEMES.light.categorical[0]);
    expect(style('phyelds/micropython').color).toBe(THEMES.light.categorical[0]);
    expect(style('collektive/jvm').color).toBe(THEMES.light.categorical[1]);
    expect(style('collektive/jvm', 'dark').color).toBe(THEMES.dark.categorical[1]);
  });

  it('tells backends of one language apart by marker and dash', () => {
    const [first, second] = [style('scafi2/js-scala2'), style('scafi2/jvm-scala2')];
    expect([first.symbol, first.dash]).toEqual([BACKEND_SYMBOLS[0], BACKEND_DASHES[0]]);
    expect([second.symbol, second.dash]).toEqual([BACKEND_SYMBOLS[1], BACKEND_DASHES[1]]);
  });

  it('never generates a hue past the eighth language', () => {
    const many = buildCatalogue(
      Array.from({ length: 9 }, (_, i) =>
        makeRecord({ target: { id: `lang${i}/vm`, display_name: `L${i} (VM)` } }),
      ),
    );
    expect(seriesStyle(info(many, 'lang8/vm'), 'light').color).toBe(THEMES.light.overflow);
  });
});
