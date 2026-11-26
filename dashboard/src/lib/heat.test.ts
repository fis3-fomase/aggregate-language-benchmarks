import { describe, expect, it } from 'vitest';
import { MIN_RATIO_SPAN, heatFill, ratioFill, ratioSpan } from './heat';
import { THEMES, divergingColor, sequentialColor } from './palette';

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

describe('ratioSpan', () => {
  it('is the largest ratio or inverse ratio', () => {
    expect(ratioSpan([1, 0.2, 3, null])).toBe(5);
  });

  it('never narrows below 2×, so noise does not read as an extreme', () => {
    expect(ratioSpan([1.02, 0.97])).toBe(MIN_RATIO_SPAN);
    expect(ratioSpan([])).toBe(MIN_RATIO_SPAN);
  });
});

describe('ratioFill', () => {
  it('diverges on a log scale centred on 1', () => {
    expect(ratioFill(1, 4, 'light').fill).toBe(divergingColor(0, 'light'));
    expect(ratioFill(4, 4, 'light').fill).toBe(divergingColor(1, 'light'));
    expect(ratioFill(0.25, 4, 'light').fill).toBe(divergingColor(-1, 'light'));
    expect(ratioFill(2, 4, 'light').fill).toBe(divergingColor(0.5, 'light'));
  });

  it('uses the neutral fill without a ratio', () => {
    expect(ratioFill(null, 4, 'dark')).toEqual({
      fill: THEMES.dark.neutral,
      ink: THEMES.dark.inkSecondary,
    });
  });
});
