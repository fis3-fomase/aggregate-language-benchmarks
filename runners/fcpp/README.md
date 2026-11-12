# FCPP runner

Runner of the benchmark workloads for [FCPP](https://github.com/fcpp/fcpp) (FieldCalc++),
honouring [`docs/runner-contract.md`](../../docs/runner-contract.md).

## Targets and artifacts

| Target | Command | `memory_command` |
|---|---|---|
| `fcpp/cpp-gcc` | `fcpp-gcc` | `fcpp-gcc-memory` |
| `fcpp/cpp-clang` | `fcpp-clang` | `fcpp-clang-memory` |

`./build.sh <out-dir>` builds the same sources with `g++` and, when available, `clang++`
(CMake `Release`: `-O3 -DNDEBUG`, C++20), one build tree per compiler under `build/`. The
`*-memory` executables differ only in linking the counting allocator; the timing executables
never pay for the instrumentation. `build.sh` needs CMake >= 3.24 and network access; set
`CMAKE_GENERATOR=Ninja` to use Ninja instead of Make.

## Build, test, lint

```sh
cmake --preset debug          # or release; Ninja, tests on, warnings as errors
cmake --build --preset debug
ctest --preset debug          # unit + conformance tests (Catch2 v3)
clang-format --dry-run -Werror $(git ls-files '*.cpp' '*.hpp')
run-clang-tidy -p build/debug "$PWD/(src|tests)/"
```

The `debug` preset keeps FCPP's assertions on, which also catches misaligned exports.
Without system packages, `uvx cmake`, `uvx ninja`, `uvx clang-format` and
`uvx clang-tidy` work (PyPI wheels).

Dependencies are fetched with `FetchContent` and pinned at the top of `CMakeLists.txt` with
`# renovate:` comments for a regex manager: FCPP by commit (`FCPP_COMMIT`, with
`FCPP_VERSION` checked against FCPP's `VERSION.txt` at configure time), nlohmann_json,
CLI11 and Catch2 by release. FCPP has no top-level CMake project: the runner compiles the
four FCPP translation units it needs (`fcpp_core`) with its own flags and includes FCPP as a
`SYSTEM` directory.

## Layout

| Module | Responsibility |
|---|---|
| `cli` | CLI11 command line → `run_config` (usage errors exit with 2) |
| `workload` | benchmark names, `--params` parsing and clamping |
| `topology`, `sensors` | topology loading (nlohmann_json) and per-node sensor values |
| `programs.hpp` | FCPP aggregate functions, workloads and `combine_spec` of the device |
| `network`, `fcpp_network.hpp`, `network_factory` | synchronous double-buffered network |
| `modes/*` | `verify`, `timing`, `memory`, `comm` protocols |
| `probes`, `alloc_counter*` | clocks and the link-time selected heap probes |
| `output`, `app`, `main` | JSON reports, exit codes, entry point |

## How FCPP is driven

Each workload is a program type, so every benchmark gets its own FCPP device type with only
the exports it uses (`calculus` + `storage` + `base`, exports as shared pointers, self exports
split from neighbour ones). A step calls `round_start`/`round_main`/`round_end`/`send` on every
node, then delivers each message, in memory and without serialization, through `receive` to
the sender itself (FCPP keeps `old`/`nbr` state in the self message, as its connectors do) and
to its neighbours. `timing_includes_serialization` is therefore `false`.

| Construct | FCPP |
|---|---|
| `evolve` | `old` |
| `share` | `nbr(CALL, init, f)` |
| `nbr` + fold | `nbr` + `min_hood` / `fold_hood` |
| `align(k)` | an aggregate function call (`channel`, `call_depth`), `LOOP` (`comm_width`) |
| `branch` | `split` (`domain_branch`) |

## Probes and comm mode

- `wall()`: `std::chrono::steady_clock`. `cpu()`: `CLOCK_THREAD_CPUTIME_ID` of the thread
  running the rounds (`null` only if `clock_gettime` fails). `collect_garbage()`: no-op.
- `live_bytes()` / `allocated_bytes()`: exact requested bytes counted by a replacement of the
  global `operator new`/`operator delete` (all alignments) in the `*-memory` executables;
  `null` in the timing executables.
- `peak_rss_kib()`: the `VmHWM` line of `/proc/self/status`.
- `bytes_to`: size of the sent message serialized with FCPP's `common::osstream`, i.e. what
  FCPP's deployment connector transmits (equal to `cur_msg_size()`), repeated for every
  neighbour: FCPP broadcasts, so `broadcastable` is always `true`. The sender id is added by
  the platform transceiver, outside FCPP, and is not included. `wire_format` is
  `fcpp-osstream`.
- `entries`: values in the broadcast export (alignment points without a value, used by
  folds, are not counted). Values kept with `old` stay local, so `state_counter` sends 0.
- `max_depth`: `null`, FCPP hashes the whole call trace into one 64-bit key.

## Deviations and notes

- The contract's `reset()` is `network::restart()` (avoids confusion with
  `std::unique_ptr::reset`).
- An unreadable or invalid topology file is a failure (exit 1), not a usage error.
- `comm` with `--warmup-rounds 0` describes the empty export a node would broadcast (2 bytes).
- Benchmarks and modes are accepted only by name (`--benchmark 3` is a usage error).
