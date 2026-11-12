<script lang="ts" module>
  export interface MissingNote {
    readonly id: string;
    readonly reason: string;
  }
</script>

<script lang="ts">
  let { notes, heading = 'Not shown' }: { notes: readonly MissingNote[]; heading?: string } =
    $props();
</script>

{#if notes.length > 0}
  <div class="missing">
    <span class="heading">{heading}:</span>
    <ul>
      {#each notes as note (note.id)}
        <li><code>{note.id}</code> — n/a, {note.reason}</li>
      {/each}
    </ul>
  </div>
{/if}

<style>
  .missing {
    font-size: 0.85rem;
    color: var(--ink-secondary);
  }

  .heading {
    font-weight: 600;
  }

  ul {
    margin: 4px 0 0;
    padding-left: 18px;
  }
</style>
