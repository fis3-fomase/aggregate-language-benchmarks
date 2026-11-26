<script lang="ts">
  import LineCard from '../components/LineCard.svelte';
  import PointPicker from '../components/PointPicker.svelte';
  import ProfileHeatmapCard from '../components/ProfileHeatmapCard.svelte';
  import RankedCard from '../components/RankedCard.svelte';
  import Segmented from '../components/Segmented.svelte';
  import SelectField from '../components/SelectField.svelte';
  import SeriesKey from '../components/SeriesKey.svelte';
  import { axisLabel } from '../lib/experiment';
  import { workloadColumns } from '../lib/matrix';
  import { describeModes, getMetric } from '../lib/metrics';
  import {
    PREFERRED_PROFILE_AXIS,
    profileMatrix,
    profiledBackends,
    rankProfiles,
    referenceProfile,
  } from '../lib/profiles';
  import { MEASUREMENT_MODES } from '../lib/record';
  import {
    benchmarksOn,
    scalingAxes,
    scalingSeries,
    sweepColumns,
    sweepContexts,
  } from '../lib/scaling';
  import { seriesStyle } from '../lib/series';
  import { profileLabel, profiledLanguages, type TargetInfo } from '../lib/targets';
  import type { ProfileColumns } from '../lib/urlState';
  import { useApp, useTheme } from '../state/context';
  import { METRIC_OPTIONS, SCALE_OPTIONS } from './options';

  const app = useApp();
  const theme = useTheme();
  const DEFAULT_REFERENCE = '';
  /** Records that predate profiles measured the default configuration of their target. */
  const PREDATES_PROFILES = 'default, no profile recorded';
  const byProfile = (target: TargetInfo) =>
    target.profile ? profileLabel(target.profile) : PREDATES_PROFILES;
  const rowLabel = (target: TargetInfo) =>
    target.profile ? target.shortName : `${target.shortName} · ${PREDATES_PROFILES}`;

  const languages = $derived(profiledLanguages(app.catalogue));
  const language = $derived(
    languages.find((l) => l.id === app.url.profileLanguage) ?? languages[0],
  );
  const metric = $derived(getMetric(app.url.profileMetric));
  const choice = $derived(
    language ? referenceProfile(language, metric.id, app.url.profileReference) : null,
  );
  const reference = $derived(choice?.profile ?? null);
  const referenceName = $derived(
    !reference || reference.isDefault
      ? `the default profile${reference ? ` (${reference.name})` : ''}`
      : reference.name,
  );
  /**
   * The reference the picker shows when none was chosen: the profile actually used, unless it only
   * stands in for a default profile that does not measure the metric (a note says so).
   */
  const shownReference = $derived(
    choice && !choice.profile.isDefault && !choice.replaced ? choice.profile.id : DEFAULT_REFERENCE,
  );
  /** Short name of the reference in ranked rows, e.g. `1.2× vs default`. */
  const referenceShort = $derived(!reference || reference.isDefault ? 'default' : reference.id);
  const point = $derived(
    app.index.points.find((p) => p.key === app.url.profilePoint) ?? app.headlinePoint,
  );
  const rankings = $derived(
    language && point
      ? rankProfiles({
          index: app.index,
          catalogue: app.catalogue,
          language,
          metric: metric.id,
          pointKey: point.key,
          reference,
        })
      : [],
  );
  /** Each profile with the style of its series on the language's first backend. */
  const profiles = $derived(
    (language?.profiles ?? []).map((profile) => ({
      profile,
      style: app.catalogue.targets
        .filter((t) => t.language === language?.id && t.profile?.id === profile.id)
        .map((t) => seriesStyle(t, theme.mode))[0],
    })),
  );

  const axes = $derived(scalingAxes(app.index));
  const axis = $derived(
    axes.find((a) => a === app.url.profileAxis) ??
      axes.find((a) => a === PREFERRED_PROFILE_AXIS) ??
      axes[0] ??
      '',
  );
  const benchmarks = $derived(benchmarksOn(app.index, axis));
  const benchmark = $derived(
    benchmarks.find((b) => b === app.url.profileSweep) ?? benchmarks[0] ?? '',
  );
  const backends = $derived(language ? profiledBackends(language) : []);
  /** Suites may sweep the axis on different networks: one at a time, where the profiles are. */
  const contexts = $derived(
    sweepContexts(app.index, axis, benchmark, new Set(backends.flatMap((b) => b.targetIds))),
  );
  const context = $derived(
    contexts.find((c) => c.key === app.url.profileContext) ?? contexts[0] ?? null,
  );
  /** Backends measured in one profile only, named so that they are not silently dropped. */
  const unprofiled = $derived(
    (language?.backends ?? []).filter((b) => !backends.includes(b)).map((b) => b.runtimeName),
  );
  const backend = $derived(backends.find((b) => b.id === app.url.profileBackend) ?? backends[0]);
  const evolution = $derived(
    backend
      ? scalingSeries({
          index: app.index,
          catalogue: app.catalogue,
          axis,
          benchmark,
          context: context?.key ?? null,
          metric: metric.id,
          targetIds: new Set(backend.targetIds),
        })
      : null,
  );
  const onSweep = $derived(app.url.profileColumns === 'sweep' && axes.length > 0);
  const matrix = $derived(
    language
      ? profileMatrix({
          index: app.index,
          catalogue: app.catalogue,
          language,
          metric: metric.id,
          reference,
          columns: onSweep
            ? sweepColumns(app.index, axis, benchmark, context?.key ?? null)
            : workloadColumns(app.index),
        })
      : null,
  );
  const columnOptions = $derived<{ value: ProfileColumns; label: string }[]>([
    { value: 'sweep', label: `${axisLabel(axis)} sweep` },
    { value: 'workloads', label: 'Canonical workloads' },
  ]);
  const atContext = $derived(context?.label ? ` at ${context.label}` : '');
  const columnsLabel = $derived(
    onSweep
      ? `${evolution?.variable?.label ?? axisLabel(axis)}${atContext}`
      : 'canonical workloads',
  );
</script>

{#if !language}
  <section class="card empty">
    <h3>No performance profiles</h3>
    <p class="secondary">
      None of the loaded languages was measured in more than one performance profile. Load results
      (schema 3) that measure a framework in each of the profiles it offers to compare them here.
    </p>
  </section>
{:else}
  <div class="stack">
    <div class="controls card" role="group" aria-label="Profile settings">
      <SelectField
        label="Language"
        value={language.id}
        options={languages.map((l) => ({ value: l.id, label: l.name }))}
        onchange={(id) => app.update({ profileLanguage: id, profileBackend: null })}
      />
      <SelectField
        label="Metric"
        value={metric.id}
        options={METRIC_OPTIONS}
        onchange={(id) => app.update({ profileMetric: id })}
      />
      <SelectField
        label="Reference"
        value={app.url.profileReference ?? shownReference}
        options={[
          { value: DEFAULT_REFERENCE, label: 'Default profile' },
          ...language.profiles
            .filter((p) => !p.isDefault)
            .map((p) => ({ value: p.id, label: p.name })),
        ]}
        onchange={(id) => app.update({ profileReference: id === DEFAULT_REFERENCE ? null : id })}
      />
    </div>
    {#if choice?.replaced}
      <p class="card stand-in">
        {choice.replaced.name} does not measure {metric.label.toLowerCase()} ({describeModes(
          choice.replaced.modes,
        )} only): ratios refer to {choice.profile.name} instead.
      </p>
    {/if}

    <section class="card" aria-labelledby="profiles-heading">
      <h3 id="profiles-heading">Profiles of {language.name}</h3>
      <ul class="profiles">
        {#each profiles as { profile, style } (profile.id)}
          <li>
            <span class="profile-name">
              {#if style}<SeriesKey {style} />{/if}
              <strong>{profileLabel(profile)}</strong>
              <code>{profile.id}</code>
            </span>
            <span class="secondary">{profile.description}</span>
            {#if profile.modes.length < MEASUREMENT_MODES.length}
              <span class="muted">Measures {describeModes(profile.modes)} only.</span>
            {/if}
          </li>
        {/each}
      </ul>
      {#if unprofiled.length > 0}
        <p class="muted note">
          Measured in a single profile, so left out below: {unprofiled.join(', ')}.
        </p>
      {/if}
    </section>

    <div class="controls card" role="group" aria-label="Experiment point">
      <PointPicker {point} onchange={(key) => app.update({ profilePoint: key })} />
    </div>
    {#if point}
      <div class="grid-2">
        {#each rankings as ranking (ranking.backend.id)}
          {@const missingReference = ranking.reference !== null && !ranking.comparison.baseline}
          <RankedCard
            title={ranking.backend.runtimeName}
            subtitle="{metric.label} on {point.label}, {metric.better} is better. Each row reads value · ratio to {referenceName} on this backend.{missingReference
              ? ' The reference has no value at this point, so no ratio is shown.'
              : ''}"
            rows={ranking.comparison.rows}
            {metric}
            baseline={ranking.comparison.baseline}
            ratioLabel={ranking.reference ? referenceShort : 'best'}
            label={byProfile}
          />
        {/each}
      </div>
    {/if}

    {#if axes.length > 0}
      <div class="controls card" role="group" aria-label="Sweep">
        <SelectField
          label="Sweep axis"
          value={axis}
          options={axes.map((a) => ({ value: a, label: axisLabel(a) }))}
          onchange={(a) => app.update({ profileAxis: a, profileSweep: null, profileContext: null })}
        />
        <SelectField
          label="Benchmark"
          value={benchmark}
          options={benchmarks.map((b) => ({ value: b, label: b }))}
          onchange={(b) => app.update({ profileSweep: b, profileContext: null })}
        />
        {#if contexts.length > 1}
          <SelectField
            label="Fixed at"
            value={context?.key ?? ''}
            options={contexts.map((c) => ({ value: c.key, label: c.label }))}
            onchange={(key) => app.update({ profileContext: key })}
          />
        {/if}
        <SelectField
          label="Backend"
          value={backend?.id ?? ''}
          options={backends.map((b) => ({ value: b.id, label: b.runtimeName }))}
          onchange={(id) => app.update({ profileBackend: id })}
        />
        <Segmented
          label="X scale"
          value={app.url.xScale}
          options={SCALE_OPTIONS}
          onchange={(v) => app.update({ xScale: v })}
        />
        <Segmented
          label="Y scale"
          value={app.url.yScale}
          options={SCALE_OPTIONS}
          onchange={(v) => app.update({ yScale: v })}
        />
      </div>
      {#if evolution && backend}
        <LineCard
          title="{metric.label} vs {evolution.variable?.label ??
            axisLabel(axis)} · {backend.runtimeName}"
          subtitle="{metric.description} of every {language.name} profile on {backend.runtimeName}, along {benchmark}{atContext}; dashes and hollow markers identify the profiles, solid lines the default one. Whiskers span the interquartile range. Click a legend entry to hide its series."
          scaling={evolution}
          {metric}
          xScale={app.url.xScale}
          yScale={app.url.yScale}
          facet={false}
          height={380}
          label={byProfile}
        />
      {/if}
    {/if}

    {#if matrix}
      <ProfileHeatmapCard {matrix} {metric} {columnsLabel} {referenceName} {rowLabel}>
        {#snippet controls()}
          {#if axes.length > 0}
            <Segmented
              label="Columns"
              value={app.url.profileColumns}
              options={columnOptions}
              onchange={(v) => app.update({ profileColumns: v })}
            />
          {/if}
        {/snippet}
      </ProfileHeatmapCard>
    {/if}
  </div>
{/if}

<style>
  h3 {
    font-family: var(--serif);
    font-size: 1.65rem;
    font-weight: 400;
    letter-spacing: -0.025em;
  }

  .profiles {
    list-style: none;
    margin: 16px 0 0;
    padding: 0;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr));
    gap: 12px;
  }

  .profiles li {
    display: grid;
    gap: 6px;
    align-content: start;
    padding: 12px;
    background: var(--neutral);
    border-radius: 6px;
    font-size: 0.85rem;
  }

  .profile-name {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 8px;
    align-items: center;
  }

  .profile-name code {
    color: var(--ink-muted);
  }

  .note {
    margin-top: 12px;
    font-size: 0.85rem;
  }

  .stand-in {
    border-color: var(--accent);
    font-size: 0.9rem;
  }

  .empty {
    display: grid;
    gap: 12px;
    padding: 48px 24px;
    justify-items: center;
    text-align: center;
    border-style: dashed;
  }

  .empty p {
    max-width: 520px;
  }
</style>
