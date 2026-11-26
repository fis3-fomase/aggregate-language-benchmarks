# Collektive runner

Runner of the benchmark suite for [Collektive](https://github.com/Collektive/collektive), built as one
Kotlin Multiplatform project (see [`docs/runner-contract.md`](../../docs/runner-contract.md)).

| Target | Artifact | Run with |
|---|---|---|
| `collektive/jvm` | `collektive-jvm.jar` (fat jar, JVM 21) | `java -jar collektive-jvm.jar …` |
| `collektive/js-node` | `js/collektive-bench.js` (Kotlin/JS IR, CommonJS, self-contained) | `node --expose-gc js/collektive-bench.js …` |
| `collektive/native` | `collektive-native.kexe` (Kotlin/Native, `linuxX64` or `linuxArm64` after the host) | `./collektive-native.kexe …` |

## Build and test

Requires JDK 21 and network access: Gradle fetches the dependencies, Kotlin/Native its toolchain
(into `~/.konan`), and Kotlin/JS a Node.js distribution for the tests.

```sh
./gradlew allTests ktlintCheck   # tests on JVM, Node.js and native; formatting and lint
./gradlew ktlintFormat           # apply the formatting
./build.sh <out-dir>             # build the three artifacts into <out-dir>
```

Versions live in `gradle/libs.versions.toml`; `*.lockfile` pin the resolved dependencies
(refresh with `./gradlew allTests assembleRunners ktlintCheck --write-locks`). The Collektive compiler
plugin is tied to the Kotlin version: upgrade them together.

## Layout

`src/commonMain/kotlin/aggbench/collektive/`: `cli` (Clikt command, mode dispatch), `topology`,
`workload` (benchmarks, parameters, scenarios), `sensors`, `programs` (the aggregate programs),
`network` (synchronous double-buffered network and message delivery), `modes`, `probes`, `output`
(kotlinx.serialization JSON). Platform source sets only hold the probes.

## Messaging

- `verify`, `timing`, `memory`: in-memory delivery (`inMemory = true`, `InMemoryMessageFactory`,
  `PerformanceProfile.ForSimulation`): values and paths are shared by reference, nothing is serialized.
- `comm`: the production wire format, `collektive-cbor-digest`: `SerializedMessageFactory` with CBOR
  values, Keccak-512 paths (`PerformanceProfile.ForDeployment.WithCryptographicPaths`), and the
  `SerializedMessage` envelope (sender included) CBOR-encoded per neighbor. Messages, paths included, are
  really decoded on reception. Collektive messages can differ per neighbor, so `bytes_to` holds one size
  per neighbor and `broadcastable` compares the bytes. `max_depth` counts the alignment tokens: a
  `PerformanceProfile` decorator wraps every alignment `Stack` and records the depth of each path it hands
  out, without changing the path.

## Probes

| Probe | JVM | Node.js | Native |
|---|---|---|---|
| `wall()` | `System.nanoTime` | `process.hrtime.bigint` | `CLOCK_MONOTONIC` |
| `cpu()` (thread) | `ThreadMXBean.currentThreadCpuTime` | `process.threadCpuUsage` (µs; `null` before Node 23.9) | `CLOCK_THREAD_CPUTIME_ID` |
| `collect_garbage()` | `System.gc` | `globalThis.gc` | `GC.collect` |
| `live_bytes()` | used heap (`MemoryMXBean`) | `process.memoryUsage().heapUsed` | `null` |
| `allocated_bytes()` | `ThreadMXBean.currentThreadAllocatedBytes` | `null` | `null` |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status` | `VmHWM` of `/proc/self/status` | `VmHWM` of `/proc/self/status` |

Native live bytes are `null` because the collector reports heap usage rounded to allocator pages (and
two consecutive collections of the same heap disagree); neither Node.js nor Kotlin/Native count
allocations.

## Deviations and quirks

- Node.js must run with `--expose-gc`: without it the runner fails (exit 1) rather than skip the
  collections the contract requires.
- In `comm`, with `--warmup-rounds 0` nothing has been sent yet: every node reports 0 entries, depth 0,
  and 0 bytes per neighbor.
- Kotlin/JS prints integral doubles without a fractional part (`1` rather than `1.0`).
- The Node.js bundle is CommonJS: kotlinx-io cannot load `fs` from an ES module.
- Collektive restricts the fields used inside a branch to the neighbors that took the same branch, so the
  gradient computes its neighbor minimum before branching on `is_source`.
- Native binaries link with `-Wl,--as-needed` (the toolchain sysroot pulls `libcrypt.so.1`, missing on
  recent distributions), and the native compiler cache is disabled because the cached Clikt and
  Clikt-Mordant libraries clash at link time.
