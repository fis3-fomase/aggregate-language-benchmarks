<script lang="ts">
  import { useApp } from '../state/context';
  import { isWideLayout } from '../state/layout';

  const app = useApp();
  let picker: HTMLInputElement | undefined = $state();

  const shortDate = (iso: string) => iso.slice(0, 16).replace('T', ' ');

  async function pick(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    await app.loadFiles(input.files ?? []);
    input.value = '';
  }
</script>

<details class="card panel" open={isWideLayout()}>
  <summary>
    <h2>Runs</h2>
    <span class="muted">{app.runs.length} loaded</span>
  </summary>
  <div class="head">
    <div class="buttons">
      <button type="button" onclick={() => picker?.click()}>Load .jsonl…</button>
      {#if app.runs.length > 0}
        <button type="button" onclick={() => app.clear()}>Clear</button>
      {/if}
    </div>
  </div>
  <input
    class="visually-hidden"
    type="file"
    accept=".jsonl,.json,.ndjson,application/x-ndjson,application/json"
    multiple
    bind:this={picker}
    onchange={pick}
  />
  {#if app.runs.length === 0}
    <p class="muted">No runs loaded. Load or drop <code>.jsonl</code> results files.</p>
  {:else}
    <ul>
      {#each app.runs as run (run.runId)}
        <li>
          <label>
            <input
              type="checkbox"
              checked={app.isRunActive(run.runId)}
              onchange={(e) => app.setRunActive(run.runId, e.currentTarget.checked)}
            />
            <span class="run">
              <strong>{run.runId}</strong>
              <span class="muted"
                >{run.suite} · {shortDate(run.startedAt)} · {run.records} records · {run.targets} targets</span
              >
              <span class="muted">from {run.sources.join(', ')}</span>
            </span>
          </label>
          <button
            type="button"
            class="remove"
            aria-label="Remove run {run.runId}"
            onclick={() => app.removeRun(run.runId)}>×</button
          >
        </li>
      {/each}
    </ul>
    {#if app.active.shadowed > 0}
      <p class="muted note">
        {app.active.shadowed} older measurements are hidden by newer runs of the same target and point.
      </p>
    {/if}
  {/if}
  {#if app.dataset.issues.length > 0}
    <details>
      <summary>{app.dataset.issues.length} lines could not be loaded</summary>
      <ul class="issues">
        {#each app.dataset.issues as issue, i (i)}
          <li><code>{issue.source}:{issue.position}</code> {issue.message}</li>
        {/each}
      </ul>
    </details>
  {/if}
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

  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .buttons {
    display: flex;
    gap: 6px;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 8px;
  }

  li {
    display: flex;
    gap: 6px;
    align-items: flex-start;
    justify-content: space-between;
  }

  label {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    min-width: 0;
  }

  input[type='checkbox'] {
    margin-top: 4px;
  }

  .run {
    display: grid;
    font-size: 0.85rem;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .remove {
    min-height: 26px;
    padding: 0 8px;
  }

  .note,
  .issues {
    font-size: 0.8rem;
  }

  .issues li {
    display: block;
    overflow-wrap: anywhere;
  }
</style>
