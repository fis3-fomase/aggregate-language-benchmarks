/** Light/dark theme: follows the system unless the viewer picks one; tokens come from `lib/palette`. */
import { THEMES, cssVariables, type ThemeMode, type ThemeTokens } from '../lib/palette';

export const THEME_PREFERENCES = ['auto', 'light', 'dark'] as const;
export type ThemePreference = (typeof THEME_PREFERENCES)[number];

const STORAGE_KEY = 'aggbench-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

function storedPreference(): ThemePreference {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return THEME_PREFERENCES.find((p) => p === value) ?? 'auto';
  } catch {
    return 'auto';
  }
}

export class ThemeStore {
  preference = $state<ThemePreference>(storedPreference());
  #systemDark = $state(matchMedia(DARK_QUERY).matches);

  readonly mode: ThemeMode = $derived(
    this.preference === 'auto' ? (this.#systemDark ? 'dark' : 'light') : this.preference,
  );
  readonly tokens: ThemeTokens = $derived(THEMES[this.mode]);

  constructor() {
    matchMedia(DARK_QUERY).addEventListener('change', (event) => {
      this.#systemDark = event.matches;
    });
  }

  setPreference(preference: ThemePreference): void {
    this.preference = preference;
    try {
      localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Storage may be unavailable (private mode, file:// restrictions); the choice still applies.
    }
  }

  /** Writes the tokens as CSS custom properties on the document root. */
  apply(root: HTMLElement): void {
    root.dataset.theme = this.mode;
    root.style.colorScheme = this.mode;
    for (const [name, value] of Object.entries(cssVariables(this.tokens)))
      root.style.setProperty(name, value);
  }
}
