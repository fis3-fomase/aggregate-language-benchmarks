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
    surface: '#fcfcfb',
    page: '#f9f9f7',
    ink: NEAR_BLACK,
    inkSecondary: '#52514e',
    inkMuted: '#6f6d68',
    grid: '#e1e0d9',
    axis: '#c3c2b7',
    border: 'rgba(11, 11, 11, 0.12)',
    neutral: '#f0efec',
    accent: '#2a78d6',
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
    surface: '#1a1a19',
    page: '#0d0d0d',
    ink: '#f0efec',
    inkSecondary: '#c3c2b7',
    inkMuted: '#a3a299',
    grid: '#2c2c2a',
    axis: '#383835',
    border: 'rgba(255, 255, 255, 0.12)',
    neutral: '#383835',
    accent: '#3987e5',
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
