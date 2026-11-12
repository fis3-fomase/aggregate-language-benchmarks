# YAAIR runner

Runner of the benchmark workloads for [YAAIR](https://crates.io/crates/yaair) 0.4, following
[`docs/runner-contract.md`](../../docs/runner-contract.md).

## Targets and artifacts

`./build.sh <out-dir>` builds (release profile: `opt-level = 3`, thin LTO, one codegen unit):

| Target | Artifact | Used for |
|---|---|---|
| `yaair/rust-native` | `yaair-native` | `verify`, `timing`, `comm` |
| `yaair/rust-native` | `yaair-native-memory` | `memory` (counting allocator) |
| `yaair/wasm-wasi` | `yaair.wasm` | `verify`, `timing`, `comm` |
| `yaair/wasm-wasi` | `yaair-memory.wasm` | `memory` (counting allocator) |

The wasm artifacts are built only when the `wasm32-wasip1` standard library is installed
(`rustup target add wasm32-wasip1`). They run on wasmtime, which must be given access to
the directory holding the topology files:

```sh
yaair-native --topology t.json --benchmark gradient --params '{}' \
  --warmup-rounds 3 --measure-rounds 5 --repetitions 3 --mode timing
wasmtime run --dir <topology-dir> yaair.wasm --topology <topology-dir>/t.json ...
```

`--dir <path>` mounts the host directory at the same path in the guest, so absolute
topology paths work unchanged.

## Development

```sh
cargo test                                   # unit, conformance (56 cases) and CLI tests
cargo test --features count-alloc            # same, with the counting allocator
cargo fmt --check
cargo clippy --all-targets -- -D warnings    # also with --features count-alloc
# the same tests on WASI (the binary-level CLI tests are native only):
CARGO_TARGET_WASM32_WASIP1_RUNNER="wasmtime run --dir $(git rev-parse --show-toplevel)" \
  cargo test --target wasm32-wasip1
```

`src/main.rs` only parses the command line and prints the result of `yaair_runner::run`.
The library is split into `cli`, `params`, `topology`, `sensors`, `programs`, `network`,
`wire`, `scenario`, `modes/{verify,timing,memory,comm}`, `probes`, `output` and the
optional `alloc_counter`.

## Implementation notes

- **Constructs**: `evolve` is `repeat`, `share` is `share`, `nbr` + fold is `neighboring`
  with `Field::min`/`aligned_map`, `branch` is `branch`, and `align(k)` is
  `branch(true, …)`: YAAIR tells sibling scopes apart by their invocation counter, so
  `channel` and `comm_width` open one scope per block/exchange and `call_depth` nests
  `D - 1` scopes around the exchange (paths of `D` tokens).
- **Field folds**: YAAIR's `Field` has no iterator. `vector_payload` sums the neighbor
  vectors through `Field::min_by`, a fold that hands every neighbor value to the comparator
  exactly once (`programs/fields.rs`, covered by unit tests).
- **Messages and serialization**: a YAAIR VM serializes every exchanged value and hands out
  its outbound message only as bytes (`VM::get_outbound`), while inbound messages are
  decoded `ValueTree`s. Each message is decoded once per step and its tree is cloned into
  the inbox of every neighbor. Serialization therefore happens inside the timed window:
  **`timing_includes_serialization = true`**.
- **Wire format** `yaair-bincode`: bincode through YAAIR's `Serializer` trait, with
  bincode 1 compatible encoding (`bincode::config::legacy()`: fixed-width little-endian
  integers, `u64` lengths), the format of the original runner. A message with one shared
  `f64` takes 51 bytes. `yaair_serde` is not used: it only offers a JSON serializer.
- **comm**: YAAIR broadcasts one message per round, so `bytes_to` repeats its size and
  `broadcastable` is always `true`. `entries` and `max_depth` come from the paths of the
  encoded message, read back with YAAIR's own `Path` type (YAAIR offers no way to
  enumerate a `ValueTree`); the depth counts the tokens of the `/`-joined path rendering.
- **Exit codes**: clap reports usage errors (unknown or repeated flag, unknown benchmark or
  mode, malformed or unknown `--params`, out-of-range round counts) with code 2; a missing,
  malformed or inconsistent topology file and framework errors exit with code 1.

## Probes

| Probe | Native | WASI (wasmtime) |
|---|---|---|
| `wall()` | `Instant` | `Instant` |
| `cpu()` | `clock_gettime(CLOCK_THREAD_CPUTIME_ID)` | WASI `thread_cputime_id` clock; wasmtime does not implement it, so `cpu_ns` is `null` |
| `collect_garbage()` | no-op (no GC) | no-op (no GC) |
| `live_bytes()`, `allocated_bytes()` | counting allocator in the `*-memory` builds, else `null` | same |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status` | the same file through the preopened `/`: the peak of the wasmtime process, compiler included |

The counting allocator (feature `count-alloc`) wraps the system allocator with relaxed
atomic counters; a reallocation counts as the allocation of the new size plus the release
of the old block. It is kept out of the timing artifacts because it slows allocation down.

## Deviations from the contract

- `comm` describes the messages of the last warm-up round, so it requires
  `--warmup-rounds >= 1` (usage error otherwise).
- Serialization is part of every timed round (see above).

## Dependencies

Versions are pinned by `Cargo.lock`. Two of them must not follow the latest release:
`wasi` stays on 0.11 (the last WASI preview 1 release; later ones target preview 2) and
`bincode` on 2.0.1 (3.0.0 is an empty release announcing the end of the project).
