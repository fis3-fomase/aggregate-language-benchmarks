# Phyelds runner

Runner of the [Phyelds](https://github.com/phyelds/phyelds) workloads, following
[`docs/runner-contract.md`](../../docs/runner-contract.md).

| Target | Runtime | Runs |
|---|---|---|
| `phyelds/cpython` | CPython 3.14 | `python -m aggbench_phyelds` |
| `phyelds/cpython-ft` | free-threaded CPython 3.14t, one thread | `python -m aggbench_phyelds` |
| `phyelds/micropython` | MicroPython 1.29 unix port | `micropython -X heapsize=256m <out-dir>/micropython/main.py` |

One package, `aggbench_phyelds`, serves every target. Its modules keep to the Python that
both CPython and MicroPython understand; `probes` picks `cpython_probes` or
`micropython_probes` at run time from `sys.implementation.name`. MicroPython has no
`argparse`, so `flags` is a minimal `--name value` parser.

## Profiles

Phyelds lets an application choose how `MutableEngine` encodes the alignment paths that key
states and messages. `--profile <id>` selects the encoding on every target and in every mode
(contract §1.1); without it the runner uses `compact`.

| Profile | Phyelds API | Path keys | `comm` wire format |
|---|---|---|---|
| `compact` (default) | `MutableEngine(paths="compact")` (`CompactPaths`) | one 30-bit integer per path, hashed segment by segment | `phyelds-binary-compact` |
| `debug` | `MutableEngine(paths="debug")` (`DebugPaths`) | the readable string of the `name@counter` segments, e.g. `"['gradient@0', 'metric@0', 'exchange@0']"` | `phyelds-binary-debug` |

Both pass every conformance case on CPython and MicroPython. An unknown or repeated
`--profile` is a usage error (exit status 2).

## Build and test

```sh
uv sync                                 # Python 3.14 environment with the dev tools
uv run pytest                           # unit, conformance and end-to-end tests on CPython
uv run --isolated --python 3.14t pytest # the same on free-threaded CPython
uv run pytest --micropython=<exe>       # also builds the bundle and tests it on MicroPython
uv run ruff check && uv run ruff format --check && uv run mypy
```

`build.sh <out-dir>` writes the MicroPython bundle into `<out-dir>/micropython/`: the
package rewritten by `python -m phyelds.micropython --prune` (ahead-of-time alignment of
`@aggregate` branches, stand-ins for the standard modules MicroPython lacks), the pruned
`phyelds` library, and the entry script `main.py`. It needs `uv` and Python 3.14.

The CPython targets run the package from an environment where it is installed, e.g.

```sh
UV_PROJECT_ENVIRONMENT=/opt/phyelds-cpython uv sync --locked --no-dev --no-editable --python 3.14
UV_PROJECT_ENVIRONMENT=/opt/phyelds-cpython-ft uv sync --locked --no-dev --no-editable --python 3.14t
/opt/phyelds-cpython/bin/python -m aggbench_phyelds --topology ... --mode verify
```

The MicroPython unix port is built from source:
`make -C mpy-cross && make -C ports/unix submodules && make -C ports/unix`, which yields
`ports/unix/build-standard/micropython`.

## Measurements

The network calls `phyelds.vm.rounds.run_round` once per device and round and hands the
outboxes over in memory, whatever the profile: no serialization happens while timing. It
reuses one engine, a `MutableEngine` on the paths of the profile, for the sequential device
calls, passing each device's previous state explicitly. Resetting the network creates a
fresh engine; state and outboxes remain double-buffered snapshots.

| Probe | CPython | MicroPython |
|---|---|---|
| `wall()` | `time.perf_counter_ns` | `time.ticks_us`, in microsecond steps |
| `cpu()` | `time.thread_time_ns` | `null`: no thread CPU clock |
| `collect_garbage()` | `gc.collect` | `gc.collect` |
| `live_bytes()` | `tracemalloc`, started in memory mode only | `gc.mem_alloc` |
| `allocated_bytes()` | `null`: CPython counts no cumulative allocation | growth of `gc.mem_alloc` over each measured round, collector disabled during that round only |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status` | `VmHWM` of `/proc/self/status` |

- The garbage collector is never disabled while timing. In memory mode, MicroPython
  collects and then disables its collector around each of the `R` measured rounds, whose
  allocations are summed: the heap needs room for one round only. With `-X heapsize=256m`,
  the heaviest case of the full suite (`vector_payload`, P = 4096, N = 128) peaks at about
  230 MB. Memory that MicroPython frees explicitly within a round (a list or dict
  moved when it grows) is not counted.
- On CPython, `@aggregate` rewrites each function the first time it runs: the cold round
  pays for it, and about 65 KB of rewritten code stay in the retained bytes whatever the
  network size.

`comm` reports the sizes of the Phyelds binary codec (`encode(outbox, binary=True)`) on
the paths of the profile: `phyelds-binary-compact` writes each key as a 4-byte integer,
`phyelds-binary-debug` as a length-prefixed UTF-8 string, so its messages grow with the
depth of the paths (with `call_depth`, D = 64, a message takes 481 bytes instead of 10).
The codec carries no sender id: addressing is left to the host. A device broadcasts a
single message, so `bytes_to` repeats its size for every neighbor and `broadcastable` is
always true. `entries` and `max_depth`, the same for every profile, come from a second
network whose paths are tuples of readable segments.

## Deviations

- `phyelds/cpython-ft` runs single-threaded, as every target: it measures the overhead of
  the interpreter without the GIL, not parallel speed-up.
- No `@aggregate` function calls itself. On CPython, the rewritten function of `@aggregate`
  calls itself without entering its alignment point again, while the build-time rewriting
  for MicroPython does enter it: recursion goes through plain functions so that both
  runtimes align the same paths (the tests compare their messages).
- A missing or malformed topology file exits with status 1, as it is not a usage error.
