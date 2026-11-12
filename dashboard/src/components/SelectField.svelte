<script lang="ts" module>
  export interface Option<V> {
    readonly value: V;
    readonly label: string;
    readonly group?: string;
  }
</script>

<script lang="ts" generics="T extends string">
  let {
    label,
    value,
    options,
    onchange,
  }: {
    label: string;
    value: T;
    options: readonly Option<T>[];
    onchange: (value: T) => void;
  } = $props();

  const id = $props.id();
  const groups = $derived(Map.groupBy(options, (o) => o.group ?? ''));
</script>

<div class="field">
  <label for={id}>{label}</label>
  <select {id} {value} onchange={(e) => onchange(e.currentTarget.value as T)}>
    {#each groups as [group, items] (group)}
      {#if group}
        <optgroup label={group}>
          {#each items as option (option.value)}
            <option value={option.value}>{option.label}</option>
          {/each}
        </optgroup>
      {:else}
        {#each items as option (option.value)}
          <option value={option.value}>{option.label}</option>
        {/each}
      {/if}
    {/each}
  </select>
</div>

<style>
  .field {
    display: grid;
    gap: 6px;
    min-width: 0;
  }

  label {
    font-size: 0.8rem;
    color: var(--ink-secondary);
    font-weight: 500;
  }
</style>
