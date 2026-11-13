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
