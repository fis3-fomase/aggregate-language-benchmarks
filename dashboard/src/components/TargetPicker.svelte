<script lang="ts">
  import { seriesStyle } from '../lib/series';
  import {
    availablePresets,
    languageState,
    presetSelection,
    setLanguage,
    toggleTarget,
  } from '../lib/selection';
  import { useApp, useTheme } from '../state/context';
  import { isWideLayout } from '../state/layout';
  import SeriesKey from './SeriesKey.svelte';

  const app = useApp();
  const theme = useTheme();
  const presets = $derived(availablePresets(app.catalogue, app.index));

  function applyPreset(id: string) {
    app.setSelection(presetSelection(id, app.catalogue, app.index));
  }
</script>

<details class="card panel" open={isWideLayout()}>
  <summary>
    <h2>Targets</h2>
    <span class="muted">{app.selection.size} of {app.catalogue.targets.length} selected</span>
  </summary>
  <div class="presets" role="group" aria-label="Quick selections">
    {#each presets as preset (preset.id)}
      <button type="button" onclick={() => applyPreset(preset.id)}>{preset.label}</button>
    {/each}
  </div>
  {#each app.catalogue.languages as language (language.id)}
    {@const state = languageState(app.selection, language)}
    <fieldset>
      <legend>
        <span class="language">{language.name}</span>
        <span class="toggles">
          <button
            type="button"
            disabled={state === 'all'}
            onclick={() => app.setSelection(setLanguage(app.selection, language, true))}
            aria-label="Select all {language.name} targets">all</button
          >
          <button
            type="button"
            disabled={state === 'none'}
            onclick={() => app.setSelection(setLanguage(app.selection, language, false))}
            aria-label="Deselect all {language.name} targets">none</button
          >
        </span>
      </legend>
      {#each language.targetIds as id (id)}
        {@const target = app.catalogue.byId.get(id)}
        {#if target}
          <label title={target.displayName}>
            <input
              type="checkbox"
              checked={app.selection.has(id)}
              onchange={() => app.setSelection(toggleTarget(app.selection, id))}
            />
            <SeriesKey style={seriesStyle(target, theme.mode)} />
            <span class="name">{target.runtimeName}<span class="id">{id}</span></span>
          </label>
        {/if}
      {/each}
    </fieldset>
  {/each}
</details>

<style>
  .panel[open] {
    display: grid;
    gap: 10px;
  }

  summary {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: 8px;
    cursor: pointer;
    font-size: 0.85rem;
  }

  summary h2 {
    font-size: 1.05rem;
    margin-right: auto;
  }

  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .presets button {
    font-size: 0.8rem;
    min-height: 28px;
    padding: 2px 8px;
  }

  fieldset {
    border: none;
    border-top: 1px solid var(--grid);
    margin: 0;
    padding: 8px 0 0;
    display: grid;
    gap: 2px;
  }

  legend {
    display: flex;
    width: 100%;
    justify-content: space-between;
    align-items: center;
    padding: 0;
  }

  .language {
    font-weight: 600;
  }

  .toggles {
    display: flex;
    gap: 4px;
  }

  .toggles button {
    font-size: 0.75rem;
    min-height: 26px;
    padding: 0 8px;
  }

  .toggles button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 32px;
    font-size: 0.9rem;
  }

  .name {
    display: grid;
    line-height: 1.2;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .id {
    font-family: var(--mono);
    font-size: 0.75rem;
    color: var(--ink-muted);
  }
</style>
