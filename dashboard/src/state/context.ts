/** Typed access to the stores shared through Svelte context. */
import { getContext, setContext } from 'svelte';
import type { AppStore } from './app.svelte';
import type { ThemeStore } from './theme.svelte';

const APP = Symbol('app');
const THEME = Symbol('theme');

export function provideStores(app: AppStore, theme: ThemeStore): void {
  setContext(APP, app);
  setContext(THEME, theme);
}

export const useApp = (): AppStore => getContext<AppStore>(APP);
export const useTheme = (): ThemeStore => getContext<ThemeStore>(THEME);
