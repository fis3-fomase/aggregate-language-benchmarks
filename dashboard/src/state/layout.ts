/** Media query of the two-column layout; below it the side panels start collapsed. */
export const WIDE_LAYOUT = '(min-width: 961px)';

export const isWideLayout = (): boolean => matchMedia(WIDE_LAYOUT).matches;
