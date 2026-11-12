/** SVG paths of the backend marker symbols, matching Observable Plot's symbol names. */
import {
  symbol,
  symbolCircle,
  symbolCross,
  symbolDiamond,
  symbolSquare,
  symbolStar,
  symbolTriangle,
  symbolWye,
  type SymbolType,
} from 'd3-shape';
import type { SymbolName } from '../lib/series';

const SYMBOLS: Readonly<Record<SymbolName, SymbolType>> = {
  circle: symbolCircle,
  square: symbolSquare,
  triangle: symbolTriangle,
  diamond: symbolDiamond,
  star: symbolStar,
  wye: symbolWye,
  cross: symbolCross,
};

/** Path centred on the origin for a marker of radius `r` (area-matched like Plot's dots). */
export function symbolPath(name: SymbolName, r: number): string {
  return symbol(SYMBOLS[name], Math.PI * r * r)() ?? '';
}
