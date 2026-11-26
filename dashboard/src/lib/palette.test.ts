import { describe, expect, it } from 'vitest';
import { THEMES, cssVariables, divergingColor, inkOn, sequentialColor } from './palette';

const HEX = /^#[0-9a-f]{6}$/;

describe('themes', () => {
  it('define eight categorical slots per mode as hex colors', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(THEMES[mode].categorical).toHaveLength(8);
      for (const color of THEMES[mode].categorical) expect(color).toMatch(HEX);
    }
  });

  it('expose chrome tokens as CSS custom properties', () => {
    const variables = cssVariables(THEMES.dark);
    expect(variables['--surface']).toBe(THEMES.dark.surface);
    expect(variables['--ink']).toBe(THEMES.dark.ink);
    expect(Object.keys(variables).every((name) => name.startsWith('--'))).toBe(true);
  });
});

describe('inkOn', () => {
  it('picks white on dark fills and near-black on light fills', () => {
    expect(inkOn('#0d366b')).toBe('#ffffff');
    expect(inkOn('#cde2fb')).toBe('#0b0b0b');
    expect(inkOn('#eda100')).toBe('#0b0b0b');
  });
});

describe('sequentialColor', () => {
  it('runs light to dark on a light surface', () => {
    expect(sequentialColor(0, 'light')).toBe(THEMES.light.sequential[0]);
    expect(sequentialColor(1, 'light')).toBe(THEMES.light.sequential.at(-1));
  });

  it('flips its anchor on a dark surface so that small values recede', () => {
    expect(sequentialColor(0, 'dark')).toBe(THEMES.dark.sequential.at(-1));
    expect(sequentialColor(1, 'dark')).toBe(THEMES.dark.sequential[0]);
  });

  it('clamps out-of-range positions', () => {
    expect(sequentialColor(-3, 'light')).toBe(sequentialColor(0, 'light'));
    expect(sequentialColor(7, 'light')).toBe(sequentialColor(1, 'light'));
  });
});

describe('divergingColor', () => {
  it('is grey at the midpoint, distinct from the no-value fill', () => {
    for (const mode of ['light', 'dark'] as const) {
      expect(divergingColor(0, mode)).toBe(THEMES[mode].divergingMid);
      expect(THEMES[mode].divergingMid).not.toBe(THEMES[mode].neutral);
    }
  });

  it('runs blue below the midpoint and red above, darker outwards on a light surface', () => {
    expect(divergingColor(-1, 'light')).toBe(THEMES.light.divergingLow[11]);
    expect(divergingColor(-0.2, 'light')).toBe(THEMES.light.divergingLow[1]);
    expect(divergingColor(1, 'light')).toBe(THEMES.light.divergingHigh[11]);
    expect(divergingColor(7, 'light')).toBe(divergingColor(1, 'light'));
  });

  it('recedes into the dark surface near the midpoint', () => {
    expect(divergingColor(0.2, 'dark')).toBe(THEMES.dark.divergingHigh[11]);
    expect(divergingColor(1, 'dark')).toBe(THEMES.dark.divergingHigh[1]);
  });

  it('darkens both arms step by step, with as many steps each', () => {
    const lightness = (hex: string) =>
      [1, 3, 5].reduce((sum, i) => sum + Number.parseInt(hex.slice(i, i + 2), 16), 0);
    const arms = [THEMES.light.divergingLow, THEMES.light.divergingHigh];
    expect(arms[1]).toHaveLength(arms[0]?.length ?? 0);
    for (const arm of arms)
      for (let i = 1; i < arm.length; i++)
        expect(lightness(arm[i] as string)).toBeLessThan(lightness(arm[i - 1] as string));
  });
});
