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
    gap: 4px;
  }

  .label {
    font-size: 0.8rem;
    color: var(--ink-secondary);
  }

  .buttons {
    display: flex;
  }

  button {
    border-radius: 0;
    margin-left: -1px;
  }

  button:first-child {
    border-radius: 6px 0 0 6px;
    margin-left: 0;
  }

  button:last-child {
    border-radius: 0 6px 6px 0;
  }
</style>
