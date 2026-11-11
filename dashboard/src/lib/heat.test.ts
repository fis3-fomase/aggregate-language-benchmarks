import { describe, expect, it } from 'vitest';
import { heatFill } from './heat';
import { THEMES, sequentialColor } from './palette';

describe('heatFill', () => {
  it('maps the slowdown on a log scale from the best to the worst cell', () => {
    expect(heatFill(1, 100, 'light').fill).toBe(sequentialColor(0, 'light'));
    expect(heatFill(10, 100, 'light').fill).toBe(sequentialColor(0.5, 'light'));
    expect(heatFill(100, 100, 'light').fill).toBe(sequentialColor(1, 'light'));
  });

  it('pairs each fill with a legible ink', () => {
    expect(heatFill(1, 100, 'light').ink).toBe('#0b0b0b');
    expect(heatFill(100, 100, 'light').ink).toBe('#ffffff');
  });

  it('uses the neutral fill when there is no slowdown', () => {
    expect(heatFill(null, 100, 'dark')).toEqual({
      fill: THEMES.dark.neutral,
      ink: THEMES.dark.inkSecondary,
    });
  });

  it('treats a single-value scale as all best', () => {
    expect(heatFill(1, 1, 'light').fill).toBe(sequentialColor(0, 'light'));
  });
});
