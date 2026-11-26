# Aggregate Language Benchmarks

Reproducible, simulator-free microbenchmarks of **Aggregate Computing** languages —
Phyelds, Collektive, ScaFi 2, ScaFi 3, FCPP, YAAIR, Protelis — across their compilation and runtime
targets (JVM, Node.js, Kotlin/Native, Scala Native, GCC, Clang, Rust, WASI, CPython,
free-threaded CPython, MicroPython).

Every target runs the **same synchronous, double-buffered network** on the **same
pre-computed topologies**, is checked for **semantic equivalence** against a reference
oracle, and is measured in isolated processes for time, memory and communication.

- [`docs/protocol.md`](docs/protocol.md) — what is measured, how, and why (metrics
  rationale, statistics, threats to validity).
- [`docs/runner-contract.md`](docs/runner-contract.md) — what a language runner must
  implement to be comparable.
- [`docs/publication.md`](docs/publication.md) — local campaigns, GitHub Pages publication and
  reviewing runtime updates.

## Quick start (Podman or Docker)

```bash
./bench build                                  # build the image with every target
./bench targets                                # list targets and their status
./bench verify --strict                        # semantic equivalence gate
./bench run --cpuset 2 --suite smoke           # quick campaign, pinned to CPU 2
./bench run --cpuset 2 --suite full            # publication campaign
./bench dashboard --port 8080                  # http://localhost:8080
```

Results land in `results/<suite>-<timestamp>.jsonl` with a report folder next to it
(`summary.csv`, `summary.md`, `summary.tex`, `dashboard.html`). The dashboard is a single
self-contained HTML file: it can be opened from disk and accepts more `.jsonl` files by
drag and drop.

Benchmark campaigns run locally. GitHub Actions runs tests, builds and semantic conformance checks;
it never measures performance or publishes new benchmark results automatically. After installing
the local dashboard dependencies with `npm --prefix dashboard ci`, publish selected measurements:

```bash
./bench publish results/full-<timestamp>.jsonl --prepare-only  # preview results/site/index.html
./bench publish results/full-<timestamp>.jsonl                 # build locally, push gh-pages
```

GitHub Pages serves the `gh-pages` branch. Runtime and framework updates arrive as Renovate PRs
without automatic merging; rerun them on the reference machine before merging and publishing.

## Targets

| Language | Calculus | Targets | Performance profiles (default first) |
|---|---|---|---|
| Phyelds | XC | `cpython`, `cpython-ft` (3.14t), `micropython` | `compact`, `debug` |
| Collektive | XC | `jvm`, `js-node`, `native` | `simulation`, `deployment-crypto`, `deployment-fast`, `low-memory-fast`, `low-memory-js` |
| ScaFi 2 | HOFC | `jvm-scala2`, `jvm-scala3`, `js-scala2`, `js-scala3` | — |
| ScaFi 3 | XC | `jvm`, `js-node`, `native` | — |
| FCPP | XC | `cpp-gcc`, `cpp-clang` | — |
| YAAIR | FC | `rust-native`, `wasm-wasi` | — |
| Protelis | HOFC | `jvm` | — |

The registry with command lines and runtime categories is [`targets.toml`](targets.toml).
Framework versions are pinned in each runner's native manifest and reported in every
record.

**Performance profiles** are implementation choices a framework offers to its users through
its public API, such as how alignment paths are represented and hashed
([runner contract §1.1](docs/runner-contract.md#11-performance-profiles)). Every target runs
once per profile; cross-language views use each language's default profile, and the dashboard's
Profiles view compares the profiles of one language. `--profiles default` keeps only the default
ones, `--profiles <id>...` the named ones (on `run` and `verify`).

## Workloads

Canonical workloads (`noop`, `state_counter`, `nbr_min`, `gradient`, `channel`) plus
orthogonal sweeps over neighborhood degree, network size, alignment depth, exchange width,
branching and payload size — see [`suites/`](suites) and the protocol.

## Repository layout

```text
├── bench, compose.yaml, Containerfile   container entry points
├── targets.toml                         target registry
├── suites/                              smoke and full campaigns
├── spec/
│   ├── schemas/                         JSON Schemas (topology, runner output, records)
│   └── conformance/                     golden results used by every runner's tests
├── orchestrator/                        `aggbench` (Python): topologies, oracle, verify,
│                                        run, reports
├── runners/<language>/                  one runner per language (native build tool)
├── dashboard/                           interactive results dashboard (Svelte + TypeScript)
└── docs/                                protocol and runner contract
```

## Development without containers

```bash
cd orchestrator && uv sync && uv run pytest          # orchestrator
runners/<language>/build.sh build/<language>         # build a runner locally
uv run --project orchestrator aggbench verify --languages yaair
uv run --project orchestrator aggbench verify --languages collektive --profiles default
```

Runtime executables are found on `PATH` or through `AGGBENCH_<NAME>` variables
(`AGGBENCH_JAVA`, `AGGBENCH_NODE`, `AGGBENCH_WASMTIME`, `AGGBENCH_MICROPYTHON`,
`AGGBENCH_PYTHON_CPYTHON`, `AGGBENCH_PYTHON_FREETHREADED`, `AGGBENCH_BUILD_DIR`).

## Adding a language or backend

Follow the checklist at the end of [`docs/protocol.md`](docs/protocol.md): implement the
runner contract test-first against `spec/conformance`, add `build.sh`, declare targets in
`targets.toml`, add a build stage to the `Containerfile`, and make
`aggbench verify --strict` pass.
