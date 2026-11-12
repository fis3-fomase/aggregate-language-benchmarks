# Results

`aggbench run` writes one JSON-lines file per campaign here
(`<suite>-<UTC timestamp>.jsonl`, schema in `spec/schemas/measurement-record.schema.json`)
plus a report directory with the same name (`summary.csv`, `summary.md`, `summary.tex`,
`dashboard.html`).

Raw runs are not versioned. Curated reference runs can be committed under `baselines/`.

## Baselines

| File | Suite | Where | Notes |
|---|---|---|---|
| `baselines/smoke-local-20261112.jsonl` | `smoke` | Intel Core i9-14900KF, Linux 6.18, pinned to one core (`taskset -c 6`), **outside the container** | Toolchains of the development machine (Rust 1.99, GCC 16, Clang 23, JDK 21, Node 26, CPython 3.14, MicroPython 1.29, Wasmtime 50). Useful as a reference and to try the dashboard; prefer container runs for publications. |

`./bench dashboard results/baselines/smoke-local-20261112.jsonl` (or
`aggbench dashboard <file>`) opens it in the dashboard.
