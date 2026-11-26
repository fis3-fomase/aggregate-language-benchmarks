# Agent guidelines

Rules for coding agents (and humans) working on this repository. They complement
[`README.md`](README.md), [`docs/protocol.md`](docs/protocol.md) (what is measured and why),
[`docs/runner-contract.md`](docs/runner-contract.md) (what a runner must implement) and
[`docs/publication.md`](docs/publication.md) (local campaigns, publication, dependency reviews).

## Repository map

| Path | Content | Tooling |
|---|---|---|
| `orchestrator/` | `aggbench`: topologies, reference oracle, conformance, verify, run, reports, publication | uv, pytest, ruff, mypy (strict) |
| `spec/` | JSON Schemas and golden conformance fixtures (generated, never edited by hand) | — |
| `runners/phyelds/` | CPython, free-threaded CPython, MicroPython | uv, pytest, ruff, mypy |
| `runners/collektive/` | Kotlin Multiplatform: JVM, Node.js, Native | Gradle wrapper + version catalog, kotlin.test, ktlint |
| `runners/scafi2/` | Scala 2.13 and 3, JVM and Scala.js | sbt cross-project, munit, scalafmt |
| `runners/scafi3/` | Scala 3, JVM, Scala.js, Scala Native | sbt cross-project, munit, scalafmt |
| `runners/fcpp/` | C++20, GCC and Clang | CMake presets, Catch2, clang-format, clang-tidy |
| `runners/yaair/` | Rust native and WASI | cargo, clippy, rustfmt |
| `runners/protelis/` | Protelis DSL on the JVM | Gradle wrapper + version catalog, kotlin.test, ktlint |
| `dashboard/` | single-file results dashboard | Vite, Svelte 5, TypeScript (strict), Observable Plot, Vitest, ESLint, Prettier |
| `targets.toml`, `suites/` | target registry and campaigns | — |
| `Containerfile`, `bench`, `compose.yaml` | reproducible image and wrapper | Podman or Docker |

## Comparability rules (non-negotiable)

1. **Semantics are defined once**, in `orchestrator/src/aggbench/oracle.py`. To change a workload,
   change the oracle and its tests, regenerate the fixtures with `uv run aggbench conformance`
   (never edit `spec/conformance` by hand), then make every runner pass again.
2. **The runner contract is authoritative.** A contract change updates, in the same series of
   commits: `docs/runner-contract.md`, `spec/schemas/runner-output.schema.json`, the orchestrator
   parser (`runner_output.py`, `summaries.py`) and every runner.
3. **Runners report raw totals**; only the orchestrator normalises them per node, round or link.
4. **Never fake or estimate a measurement.** A quantity that is not exactly measurable is `null`.
   Never copy wall time into CPU time, never report `sizeof` or peak deltas as allocations.
5. **Same execution conditions everywhere**: single-threaded rounds; the GC is collected before
   each repetition and never disabled or tuned; CPU time is the one of the thread running the
   rounds; peak RSS is the runner's own `VmHWM` from `/proc/self/status`.
6. **Structure is part of the benchmark**: `call_depth` opens D nested alignment scopes,
   `comm_width` performs W keyed exchanges, `domain_branch` goes through ⌈log₂B⌉ real branches,
   `vector_payload` exchanges the whole vector, `channel` composes three stateful blocks.
7. A target whose framework API forces serialization inside the timed round sets
   `timing_includes_serialization = true` in `targets.toml`.
8. **Deterministic command lines**: every JVM target uses `-Xms512m -Xmx4g -XX:+UseG1GC`, Node
   targets use `--expose-gc`, Wasmtime runs with `-C cache=n -C parallel-compilation=n`.
9. **Performance profiles are the framework's own choices** (runner contract §1.1), declared in
   `targets.toml` and selected with `--profile`: never benchmark-specific tuning. Every profile
   passes the conformance cases; cross-language comparisons use each language's default profile.

## Measurements and publication

- Campaigns run **only on local reference hardware**, pinned to a CPU set
  (`./bench run --cpuset <cpu> --suite <suite>`). CI never measures performance and never
  publishes. Do not start a campaign or a publication unless asked: they are long and need an
  otherwise idle machine.
- Compare only runs with the same suite, protocol, machine and CPU allocation: the peak RSS of
  managed runtimes depends on the visible CPUs.
- Publish with `./bench publish <explicit .jsonl files>` (see `docs/publication.md`): results are
  never picked up implicitly, `gh-pages` is never force-pushed.
- Runtime and framework updates (Renovate PRs labelled `benchmark-required`) are merged only after
  the local review of `docs/publication.md`: `./bench build`, `./bench verify --strict`, a `full`
  campaign on the reference machine, and a comparison with the published baseline.
- Raw runs are not committed. Curated results and comparisons go in `results/baselines/`, with a
  row in `results/README.md` stating machine, CPU pinning, container or not, and caveats.

## How to work

- **Test-driven**: write a failing test, make it pass, refactor. A new runner starts from the
  conformance tests, which drive the programs one by one.
- **Small increments**: commit after every green step; keep unrelated changes in separate commits.
- **Commits**: [Conventional Commits](https://www.conventionalcommits.org/), **subject line only**
  (no body), imperative, lower case, no final period. The scope names the component:
  an orchestrator module (`stats`, `report`, `cli`, ...), a runner (`yaair`, `scafi3`, ...),
  `dashboard`, `spec`, `targets`, `results` or `deps`.
  **No AI attribution of any kind** (no `Co-Authored-By`, no "Generated with ...").
- Never rewrite published history: fix mistakes with a new commit.
- **Clean code**: small single-responsibility modules and functions, intention-revealing names,
  named constants, no duplication, no dead code; comments explain *why*, not *what*. Use each
  language's idioms (sealed types, iterators, RAII, extension or context functions, ...).
- **Idiomatic tooling**: the ecosystem's build tool, test framework, formatter and linter, and real
  JSON and CLI libraries. The only hand-written CLI parser is Phyelds', because MicroPython has no
  `argparse`.
- **Versions** are pinned in native manifests and lockfiles, and in annotated `Containerfile`
  `ARG`s; Renovate updates them. Do not reintroduce a central versions file. `FCPP_VERSION` must
  match FCPP's `VERSION.txt` at `FCPP_COMMIT` (the configure step checks it).
- Keep documentation in sync: each runner `README.md` lists targets, artifacts, probes (which are
  `null` and why) and deviations from the contract.

## Checks

The same commands run in CI (`.github/workflows/ci.yml`):

| Component | Commands (from its directory) |
|---|---|
| orchestrator | `uv sync --locked`; `uv run ruff check . && uv run ruff format --check .`; `uv run mypy`; `uv run pytest`; `uv run aggbench conformance --check` |
| phyelds | `uv run ruff check . && uv run ruff format --check .`; `uv run mypy`; `uv run pytest`; `uv run --isolated --python 3.14t pytest`; with a MicroPython build: `uv run pytest --micropython=<exe>` |
| collektive | `./gradlew allTests ktlintCheck` |
| protelis | `./gradlew test ktlintCheck` |
| scafi2 | `sbt scalafmtCheckAll scalafmtSbtCheck +test` |
| scafi3 | `sbt scalafmtCheckAll scalafmtSbtCheck test` (Scala Native needs `clang`, `clang++`, `lld`) |
| fcpp | `cmake --preset debug && cmake --build --preset debug && ctest --preset debug` (and `release`); `uvx clang-format@23.1.5 --dry-run -Werror $(git ls-files '*.cpp' '*.hpp')` |
| yaair | `cargo fmt --check`; `cargo clippy --all-targets [--features count-alloc] -- -D warnings`; `cargo test [--features count-alloc]` |
| dashboard | `npm ci`; `npm run verify`; `npm run build` |

End to end: `./bench build && ./bench verify --strict`. Without containers, build a runner with
`runners/<lang>/build.sh build/<lang>` and run
`uv run --project orchestrator aggbench verify --languages <lang> --strict`, pointing at the
runtimes through `AGGBENCH_JAVA`, `AGGBENCH_NODE`, `AGGBENCH_WASMTIME`, `AGGBENCH_MICROPYTHON`,
`AGGBENCH_PYTHON_CPYTHON`, `AGGBENCH_PYTHON_FREETHREADED` and `AGGBENCH_BUILD_DIR`.

## Adding a language or backend

1. Implement the runner test-first against `spec/conformance/cases.json`, following
   `docs/runner-contract.md`.
2. Add `runners/<lang>/build.sh <out-dir>` (fixed artifact names) and `runners/<lang>/README.md`.
3. Declare the language (with the manifest that pins its version) and its targets in
   `targets.toml`.
4. Add a build stage to the `Containerfile`, a job to `.github/workflows/ci.yml`, and Renovate
   rules if the ecosystem needs them.
5. `aggbench verify --targets <lang>/<backend> --strict` must pass; update the README target table.

## Known pitfalls

- Linux `ru_maxrss` of a child includes the parent's resident set at `fork`: runners read their
  own `VmHWM` instead.
- The JVM's `OperatingSystemMXBean.getProcessCpuTime` advances in 10 ms ticks: use the thread CPU
  time (`ThreadMXBean`).
- Node needs `--expose-gc`; `process.threadCpuUsage` exists only from Node.js 23.9 on.
- Wasmtime caches compiled modules under `~/.cache`: without `-C cache=n` the footprint depends on
  that hidden state.
- With a single visible CPU the JVM picks SerialGC: G1 is set explicitly.
- Collektive aligns `if` arms: a neighbour field read inside an arm only contains the neighbours
  that took the same arm.
- Phyelds aligns self-recursive `@aggregate` functions differently on CPython and MicroPython:
  recurse through plain functions.
- ScaFi 2's `foldhoodPlus` evaluates `nbrRange` on the device itself: the sensor has a self entry.
- At `-O3` compilers may elide `new`/`delete` pairs: allocation-counter tests call
  `::operator new` directly.
- `bincode` must stay below 3 and `wasi` at 0.11 (WASI preview 1); Renovate rules enforce it.
