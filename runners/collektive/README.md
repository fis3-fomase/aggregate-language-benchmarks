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
`alignment` (performance profiles), `network` (synchronous double-buffered network and message
delivery), `modes`, `probes`, `output` (kotlinx.serialization JSON). Platform source sets only hold the
probes.

## Performance profiles

Collektive requires every round to choose a `PerformanceProfile`, which decides how alignment paths are
represented and hashed. The runner exposes the profiles of the Collektive API through `--profile <id>`
(runner contract, §1.1); without the flag it uses `deployment-crypto`, the default declared in `targets.toml`.

| `--profile` | Collektive API | Paths | `comm` |
|---|---|---|---|
| `simulation` | `PerformanceProfile.ForSimulation` | token lists, not serializable | no (exit code 2) |
| `deployment-crypto` (default) | `PerformanceProfile.ForDeployment.WithCryptographicPaths()` | Keccak-512 of the token list | `collektive-cbor-deployment-crypto` |
| `deployment-fast` | `PerformanceProfile.ForDeployment.Fast()` | XXHash32 of the token list | `collektive-cbor-deployment-fast` |
| `low-memory-fast` | `PerformanceProfile.ForDeployment.LowMemory.Fast` | one Murmur3-128 hash per nesting level | `collektive-cbor-low-memory-fast` |
| `low-memory-js` | `PerformanceProfile.ForDeployment.LowMemory.JsFriendly` | one XXHash32 hash per nesting level (`IntPath`) | `collektive-cbor-low-memory-js` |

Every profile passes every conformance case, in memory and over the wire, on the three platforms.

## Messaging

- `verify`, `timing`, `memory`: in-memory delivery (`inMemory = true`, `InMemoryMessageFactory`) with the
  stacks of the selected profile: values and paths are shared by reference, nothing is serialized. Only
  the path representation changes from one profile to another.
- `comm`: the production wire format, `collektive-cbor-<profile>`: `SerializedMessageFactory` with CBOR
  values, the serializable paths of the selected profile, and the `SerializedMessage` envelope (sender
  included) CBOR-encoded per neighbor. Messages, paths included, are really decoded on reception.
  Collektive messages can differ per neighbor, so `bytes_to` holds one size per neighbor and
  `broadcastable` compares the bytes. `max_depth` counts the alignment tokens, hence it is the same for
  every profile: a `PerformanceProfile` decorator wraps every alignment `Stack` of the profile and
  records the depth of each path it hands out, without changing the path (the decorator only runs in
  `comm`, which measures bytes, not time).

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
- `--mode comm` needs a profile with serializable paths: with `simulation` the runner exits with code 2.
- `collektive-cbor-deployment-crypto` replaces the `collektive-cbor-digest` format of Collektive 28: the
  same Keccak-512 paths, now encoded with a one-character type tag (one more byte per path).
- In `comm`, with `--warmup-rounds 0` nothing has been sent yet: every node reports 0 entries, depth 0,
  and 0 bytes per neighbor.
- Kotlin/JS prints integral doubles without a fractional part (`1` rather than `1.0`).
- The Node.js bundle is CommonJS: kotlinx-io cannot load `fs` from an ES module.
- Collektive restricts the fields used inside a branch to the neighbors that took the same branch, so the
  gradient computes its neighbor minimum before branching on `is_source`.
- Native binaries link with `-Wl,--as-needed` (the toolchain sysroot pulls `libcrypt.so.1`, missing on
  recent distributions), and the native compiler cache is disabled because the cached Clikt and
  Clikt-Mordant libraries clash at link time.
