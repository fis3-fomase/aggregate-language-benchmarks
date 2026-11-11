import { describe, expect, it } from 'vitest';
import { THEMES, cssVariables, inkOn, sequentialColor } from './palette';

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
