/**
 * Colour tokens for both themes: the single source for CSS (via custom properties) and charts.
 *
 * Categorical slots are the validated default order (adjacent CVD ΔE ≥ 8.4, normal-vision
 * ΔE ≥ 19.3 in both modes for the six language slots); light-mode aqua, yellow and magenta sit
 * below 3:1 on the surface, so every chart ships labels or a table twin.
 */
export type ThemeMode = 'light' | 'dark';

export interface ThemeTokens {
  readonly surface: string;
  readonly page: string;
  readonly ink: string;
  readonly inkSecondary: string;
  readonly inkMuted: string;
  readonly grid: string;
  readonly axis: string;
  readonly border: string;
  /** Fill for "no value" cells: the neutral midpoint, never a hue. */
  readonly neutral: string;
  readonly accent: string;
  readonly categorical: readonly string[];
  /** Series beyond the eighth slot: never a generated hue. */
  readonly overflow: string;
  /** One-hue ramp (steps 100–700), light to dark. */
  readonly sequential: readonly string[];
}

const BLUE_RAMP = [
  '#cde2fb',
  '#b7d3f6',
  '#9ec5f4',
  '#86b6ef',
  '#6da7ec',
  '#5598e7',
  '#3987e5',
  '#2a78d6',
  '#256abf',
  '#1c5cab',
  '#184f95',
  '#104281',
  '#0d366b',
] as const;

const WHITE = '#ffffff';
const NEAR_BLACK = '#0b0b0b';

export const THEMES: Readonly<Record<ThemeMode, ThemeTokens>> = {
  light: {
    surface: '#ffffff',
    page: '#ffffff',
    ink: NEAR_BLACK,
    inkSecondary: '#555555',
    inkMuted: '#707070',
    grid: '#eaeaea',
    axis: '#cccccc',
    border: '#dcdcdc',
    neutral: '#f3f3f3',
    accent: '#762c7f',
    categorical: [
      '#2a78d6',
      '#eb6834',
      '#1baf7a',
      '#eda100',
      '#e87ba4',
      '#008300',
      '#6250d6',
      '#e34948',
    ],
    overflow: '#898781',
    sequential: BLUE_RAMP,
  },
  dark: {
    surface: '#191919',
    page: '#111111',
    ink: '#f5f5f5',
    inkSecondary: '#c2c2c2',
    inkMuted: '#a0a0a0',
    grid: '#2d2d2d',
    axis: '#454545',
    border: '#383838',
    neutral: '#252525',
    accent: '#b77dbf',
    categorical: [
      '#3987e5',
      '#d95926',
      '#199e70',
      '#c98500',
      '#d55181',
      '#008300',
      '#9085e9',
      '#e66767',
    ],
    overflow: '#898781',
    sequential: BLUE_RAMP,
  },
};

/** CSS custom properties for the chrome tokens, e.g. `--surface`, `--ink-muted`. */
export function cssVariables(tokens: ThemeTokens): Record<string, string> {
  const chrome = Object.entries(tokens).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string',
  );
  return Object.fromEntries(
    chrome.map(([name, value]) => [
      `--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`,
      value,
    ]),
  );
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a: number, b: number): number =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Text colour for a label inside a fill: white or near-black, whichever contrasts more. */
export function inkOn(fill: string): string {
  const luminance = relativeLuminance(fill);
  return contrast(luminance, relativeLuminance(WHITE)) >=
    contrast(luminance, relativeLuminance(NEAR_BLACK))
    ? WHITE
    : NEAR_BLACK;
}

/** Quantised sequential colour for a position in [0, 1]; small values recede into the surface. */
export function sequentialColor(position: number, mode: ThemeMode): string {
  const ramp = mode === 'light' ? THEMES.light.sequential : [...THEMES.dark.sequential].reverse();
  const clamped = Math.min(1, Math.max(0, position));
  return ramp[Math.round(clamped * (ramp.length - 1))] ?? THEMES[mode].neutral;
}
