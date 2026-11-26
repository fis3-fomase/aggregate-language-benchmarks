/** Export a chart card as a standalone SVG or PNG, with its title and legend drawn in. */
import type { SeriesStyle } from '../lib/series';
import { FONT_FAMILY, FONT_SIZE, type ChartTheme } from './common';
import { symbolPath } from './symbols';

export interface LegendEntry {
  readonly id: string;
  readonly label: string;
  readonly style: SeriesStyle;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const PADDING = 16;
const TITLE_SIZE = 16;
const LEGEND_ROW = 22;
const LEGEND_KEY = 30;
const LEGEND_GAP = 18;
const PNG_SCALE = 2;
const CHAR_WIDTH = 0.6;

function element<K extends keyof SVGElementTagNameMap>(
  name: K,
  attributes: Record<string, string | number>,
): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

function legendKey(entry: LegendEntry, x: number, y: number, theme: ChartTheme): SVGGElement {
  const group = element('g', { transform: `translate(${x},${y})` });
  const { color, dash, symbol, hollow } = entry.style;
  group.append(
    element('line', {
      x1: 0,
      x2: LEGEND_KEY - 6,
      y1: 0,
      y2: 0,
      stroke: color,
      'stroke-width': 2,
      'stroke-dasharray': dash === 'none' ? '' : dash,
    }),
    element('path', {
      d: symbolPath(symbol, 5),
      transform: `translate(${(LEGEND_KEY - 6) / 2},0)`,
      fill: hollow ? theme.tokens.surface : color,
      stroke: hollow ? color : theme.tokens.surface,
      'stroke-width': 1.5,
    }),
  );
  const label = element('text', { x: LEGEND_KEY, y: 4, fill: theme.tokens.ink });
  label.textContent = entry.label;
  group.append(label);
  return group;
}

/** Builds one SVG holding the title, every plot of the card, and the legend. */
export function composeSvg(
  plots: readonly SVGSVGElement[],
  title: string,
  legend: readonly LegendEntry[],
  theme: ChartTheme,
): SVGSVGElement {
  const width = Math.max(320, ...plots.map((p) => p.width.baseVal.value)) + 2 * PADDING;
  const root = element('svg', {
    xmlns: SVG_NS,
    'font-family': FONT_FAMILY,
    'font-size': FONT_SIZE,
  });
  let y = PADDING + TITLE_SIZE;
  const heading = element('text', {
    x: PADDING,
    y,
    'font-size': TITLE_SIZE,
    'font-weight': 600,
    fill: theme.tokens.ink,
  });
  heading.textContent = title;
  root.append(heading);
  y += PADDING;
  for (const plot of plots) {
    const copy = plot.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('x', String(PADDING));
    copy.setAttribute('y', String(y));
    root.append(copy);
    y += plot.height.baseVal.value + PADDING;
  }
  let x = PADDING;
  y += LEGEND_ROW / 2;
  for (const entry of legend) {
    const entryWidth = LEGEND_KEY + entry.label.length * FONT_SIZE * CHAR_WIDTH + LEGEND_GAP;
    if (x + entryWidth > width - PADDING && x > PADDING) {
      x = PADDING;
      y += LEGEND_ROW;
    }
    root.append(legendKey(entry, x, y, theme));
    x += entryWidth;
  }
  const height = y + (legend.length > 0 ? LEGEND_ROW : 0);
  root.setAttribute('width', String(width));
  root.setAttribute('height', String(height));
  root.setAttribute('viewBox', `0 0 ${width} ${height}`);
  root.prepend(element('rect', { width, height, fill: theme.tokens.surface }));
  return root;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href: url, download: filename });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const fileSlug = (title: string): string =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const serialize = (svg: SVGSVGElement): string => new XMLSerializer().serializeToString(svg);

export function downloadSvg(svg: SVGSVGElement, title: string): void {
  downloadBlob(new Blob([serialize(svg)], { type: 'image/svg+xml' }), `${fileSlug(title)}.svg`);
}

export async function downloadPng(svg: SVGSVGElement, title: string): Promise<void> {
  const [width, height] = [svg.width.baseVal.value, svg.height.baseVal.value];
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialize(svg))}`;
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), {
    width: width * PNG_SCALE,
    height: height * PNG_SCALE,
  });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas unavailable');
  context.scale(PNG_SCALE, PNG_SCALE);
  context.drawImage(image, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (blob) downloadBlob(blob, `${fileSlug(title)}.png`);
}
