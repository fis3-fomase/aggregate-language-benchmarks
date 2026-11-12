<script lang="ts" generics="T extends string">
  let {
    label,
    value,
    options,
    onchange,
  }: {
    label: string;
    value: T;
    options: readonly { value: T; label: string }[];
    onchange: (value: T) => void;
  } = $props();
</script>

<div class="field" role="group" aria-label={label}>
  <span class="label">{label}</span>
  <div class="buttons">
    {#each options as option (option.value)}
      <button
        type="button"
        aria-pressed={option.value === value}
        onclick={() => onchange(option.value)}>{option.label}</button
      >
    {/each}
  </div>
</div>

<style>
  .field {
    display: grid;
    gap: 6px;
    min-width: 0;
  }

  .label {
    font-size: 0.8rem;
    color: var(--ink-secondary);
    font-weight: 500;
  }

  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 2px;
    padding: 3px;
    border-radius: 999px;
    background: var(--neutral);
    width: fit-content;
  }

  button {
    border-radius: 999px;
    border-color: transparent;
    background: transparent;
    min-height: 30px;
    padding: 4px 12px;
    font-size: 0.85rem;
    color: var(--ink-secondary);
  }

  button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--surface);
  }
</style>
