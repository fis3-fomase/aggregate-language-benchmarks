# Results

`aggbench run` writes one JSON-lines file per campaign here
(`<suite>-<UTC timestamp>.jsonl`, schema in `spec/schemas/measurement-record.schema.json`)
plus a report directory with the same name (`summary.csv`, `summary.md`, `summary.tex`,
`dashboard.html`).

Raw runs are not versioned. Curated reference runs can be committed under `baselines/`.

`./bench publish <results.jsonl>...` builds the dashboard locally and publishes only the selected
measurements to the `gh-pages` branch. Use `--prepare-only` to inspect `results/site/index.html`
without pushing. The site includes the raw snapshot, summaries and `publication.json` provenance;
unselected runs and other files in this directory stay local. See [publication](../docs/publication.md).

## Baselines

| File | Suite | Where | Notes |
|---|---|---|---|
| `baselines/smoke-local-20261112.jsonl` | `smoke` | Intel Core i9-14900KF, Linux 6.18, pinned to one core (`taskset -c 6`), **outside the container** | Toolchains of the development machine (Rust 1.99, GCC 16, Clang 23, JDK 21, Node 26, CPython 3.14, MicroPython 1.29, Wasmtime 50). Useful as a reference and to try the dashboard; prefer container runs for publications. |
| `baselines/phyelds-10.0.1-reference-20261112.jsonl` | canonical reference | Same local machine, CPU 6, CPython 3.14.7 / 3.14.7t and MicroPython, outside the container | Fresh Phyelds 10.0.1 reference: five canonical workloads per target, using the full timing protocol. |
| `baselines/phyelds-10.0.4-local-20261112.jsonl` | `full`, Phyelds only | Same local machine and runtimes, CPU 6, outside the container | Phyelds 10.0.4 with engine reuse: 183 measurements across all three targets; 1 records with known mode failures, none new. |
| `baselines/protelis-20.1.0-local-20261113.jsonl` | `full`, Protelis only | Same local machine, Temurin JDK 21.0.13, CPU 6 (`taskset -c 6`), outside the container | Protelis 20.1.0 (`protelis/jvm`): 61 measurements across every experiment point of `full`, zero mode failures; exploratory local run outside the container. |
| `baselines/full-profiles-local-20261127.jsonl` | `full`, every target and performance profile | Same local machine, CPU 6 (`taskset -c 6`), outside the container | Collektive 30.0.0 and Phyelds 10.4.0 with their performance profiles: 2,013 measurements over 33 configurations (target × profile), 6 timing timeouts. Temurin JDK 21.0.13.1, Node 26.8.1, Wasmtime 50.0.1, uv-managed CPython 3.14.7 and 3.14.7t, MicroPython 1.29.0, Rust 1.99, GCC 16.2, Clang 23.1. Assembled from six runs, with a caveat on timings: see below. |

`./bench dashboard results/baselines/smoke-local-20261112.jsonl` (or
`aggbench dashboard <file>`) opens it in the dashboard.

## Phyelds 10.0.4 review

`baselines/phyelds-10.0.4-comparison-20261112.csv` pairs the five canonical workloads of the fresh 10.0.1
reference with the 10.0.4 full run. Its JSON companion contains geometric-mean wall-time comparisons,
validation counts and source artifact paths. Parameters, timing protocol and CPU affinity match.
The full run has 1 records with mode failures and no new failures relative to the published
baseline. Details remain in the measurement records and comparison JSON.
The updated runner uses the new `engine_instance` API to reuse one engine across sequential device
calls, while state and messages remain double-buffered.

Other background jobs were active on the machine: these are exploratory local results, not isolated
publication measurements. The record-level provenance identifies the source revisions and runtime
environments that actually produced each dataset.

## Performance profiles campaign

`baselines/full-profiles-local-20261127.jsonl` joins six runs of `full`, identified by the
`run_id` of each record:

- 2026-11-26: every target and profile (`full-20261126T145451Z`, `full-20261126T182351Z`,
  `full-20261126T184711Z`), without the records replaced below.
- 2026-11-27: `phyelds/cpython` again (`full-20261127T113557Z`). On 2026-11-26 its interpreter was,
  by mistake, the free-threaded build: those records are left out.
- 2026-11-27: Collektive `simulation` and `deployment-crypto` again (`full-20261127T115510Z`,
  `full-20261127T121400Z`), after `deployment-crypto` became Collektive's default profile. The
  2026-11-26 records of both profiles still carried the previous default and are left out.

Timing timed out (600 s) for `phyelds/micropython` on `vector_payload` P=4096 (both profiles) and
for `collektive/js-node` on `channel` N=4096 (`low-memory-fast` and `deployment-crypto`), and on
`call_depth` D=64 and `comm_width` W=32 (`deployment-crypto`). Memory and communication were measured
at those points.

The 2026-11-27 runs went during the day, with the machine in use: `taskset` keeps the runner on
CPU 6, but not other processes off CPU 6 or its hyperthread sibling (CPU 7). On the Collektive
configurations measured both days, wall time on 2026-11-27 is 6–9% higher (geometric mean), while
peak RSS, allocations and packet sizes agree within 1%. Timings of `phyelds/cpython` and of the
Collektive `simulation` and `deployment-crypto` profiles are therefore slightly pessimistic against
the other configurations; ratios between those two Collektive profiles are not affected.
`deployment-crypto` takes 2.1× (JVM), 2.0× (Kotlin/Native) and 14× (Node.js) the wall time of
`simulation`.

Against the published 2026-11-12 run, targets whose code did not change are about 12% faster
(machine drift). Collektive 30.0.0 in `simulation` (measured on 2026-11-26) takes 0.88× the wall
time of 28.3.5, the drift alone. Phyelds 10.4.0 takes 0.69× the wall time of 10.0.4 on CPython
(+14% peak RSS), 0.73× on CPython 3.14t and 0.82× on MicroPython: about 12 points of that are the
drift, and the interpreter build of the 2026-11-12 run can no longer be checked.
