<script lang="ts">
  import { seriesStyle } from '../lib/series';
  import {
    availablePresets,
    languageState,
    presetSelection,
    selectProfiles,
    setLanguage,
    toggleTarget,
    type ProfileScope,
  } from '../lib/selection';
  import { profileLabel, profiledLanguages } from '../lib/targets';
  import { useApp, useTheme } from '../state/context';
  import { isWideLayout } from '../state/layout';
  import SeriesKey from './SeriesKey.svelte';

  const PROFILE_SCOPES: readonly { scope: ProfileScope; label: string }[] = [
    { scope: 'default', label: 'Default profiles' },
    { scope: 'all', label: 'All profiles' },
  ];

  const app = useApp();
  const theme = useTheme();
  const presets = $derived(availablePresets(app.catalogue, app.index));
  const hasProfiles = $derived(profiledLanguages(app.catalogue).length > 0);

  function applyPreset(id: string) {
    app.setSelection(presetSelection(id, app.catalogue, app.index));
  }
</script>

{#snippet option(id: string, nested: boolean)}
  {@const target = app.catalogue.byId.get(id)}
  {#if target}
    <!-- Under its backend heading, a profile is named by itself. -->
    {@const profile = nested ? target.profile : null}
    <label class:profile={nested} title={profile?.description ?? target.displayName}>
      <input
        type="checkbox"
        checked={app.selection.has(id)}
        onchange={() => app.setSelection(toggleTarget(app.selection, id))}
      />
      <SeriesKey style={seriesStyle(target, theme.mode)} />
      <span class="name"
        >{profile ? profileLabel(profile) : target.shortName}<span class="id"
          >{profile?.id ?? id}</span
        ></span
      >
    </label>
  {/if}
{/snippet}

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
  {#if hasProfiles}
    <div class="scope" role="group" aria-label="Profiles of the selected targets">
      <span class="muted">Profiles of the selected targets</span>
      <div class="presets">
        {#each PROFILE_SCOPES as { scope, label } (scope)}
          <button
            type="button"
            onclick={() => app.setSelection(selectProfiles(app.selection, app.catalogue, scope))}
            >{label}</button
          >
        {/each}
      </div>
    </div>
  {/if}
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
      {#each language.backends as backend (backend.id)}
        {#if backend.targetIds.length > 1}
          <div class="backend" role="group" aria-label="{backend.runtimeName} profiles">
            <span class="name backend-name"
              >{backend.runtimeName}<span class="id">{backend.id}</span></span
            >
            {#each backend.targetIds as id (id)}{@render option(id, true)}{/each}
          </div>
        {:else}
          {#each backend.targetIds as id (id)}{@render option(id, false)}{/each}
        {/if}
      {/each}
    </fieldset>
  {/each}
</details>

<style>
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

  .scope {
    display: grid;
    gap: 6px;
    font-size: 0.8rem;
  }

  .backend {
    display: grid;
    gap: 2px;
  }

  .backend-name {
    padding: 6px 4px 2px;
    font-size: 0.9rem;
  }

  label.profile {
    margin-left: 10px;
    padding-left: 10px;
    border-left: 2px solid var(--grid);
    border-radius: 0 4px 4px 0;
  }

  fieldset {
    border: none;
    border-top: 1px solid var(--grid);
    margin: 0;
    padding: 12px 0 0;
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
    font-weight: 650;
    font-size: 0.85rem;
  }

  .toggles {
    display: flex;
    gap: 4px;
  }

  .toggles button {
    font-size: 0.75rem;
    min-height: 26px;
    padding: 0 8px;
    border: none;
    background: transparent;
    color: var(--ink-secondary);
  }

  label {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    font-size: 0.9rem;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
  }

  label:hover {
    background: var(--neutral);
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
