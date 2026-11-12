<script lang="ts">
  let {
    render,
    label,
    minWidth = 0,
  }: {
    render: (width: number) => Element;
    label: string;
    minWidth?: number;
  } = $props();

  let width = $state(0);

  /** Attachment: (re)draws the chart whenever the width or the chart's inputs change. */
  function draw(host: HTMLElement) {
    if (width === 0) return;
    host.replaceChildren(render(Math.max(width, minWidth)));
  }
</script>

<div class="scroll" bind:clientWidth={width}>
  <div class="plot-host" role="img" aria-label={label} {@attach draw}></div>
</div>

<style>
  .scroll {
    overflow-x: auto;
    overflow-y: hidden;
    max-width: 100%;
  }

  .plot-host :global(svg) {
    display: block;
  }
</style>
