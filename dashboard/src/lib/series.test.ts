import { describe, expect, it } from 'vitest';
import { makeRecord } from '../test/builders';
import { profileRecords } from '../test/fixtures';
import { THEMES } from './palette';
import { BACKEND_SYMBOLS, DASHES, seriesStyle } from './series';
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
    expect([first.symbol, first.dash, first.hollow]).toEqual([
      BACKEND_SYMBOLS[0],
      DASHES[0],
      false,
    ]);
    expect([second.symbol, second.dash, second.hollow]).toEqual([
      BACKEND_SYMBOLS[1],
      DASHES[1],
      false,
    ]);
  });

  it('tells profiles apart by dash and hollow markers, backends by marker', () => {
    const profiled = buildCatalogue(profileRecords());
    const profile = (id: string) => seriesStyle(info(profiled, id), 'light');
    expect(profile('collektive/jvm')).toMatchObject({
      symbol: BACKEND_SYMBOLS[1],
      dash: DASHES[0],
      hollow: false,
    });
    expect(profile('collektive/jvm@low-memory-fast')).toMatchObject({
      color: profile('collektive/jvm').color,
      symbol: BACKEND_SYMBOLS[1],
      dash: DASHES[2],
      hollow: true,
    });
    expect(profile('collektive/js-node@low-memory-fast')).toMatchObject({
      symbol: BACKEND_SYMBOLS[0],
      dash: DASHES[2],
    });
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
