# ScaFi 3 runner

Runner of the [runner contract](../../docs/runner-contract.md) for
[ScaFi 3](https://github.com/scafi/scafi3), built from one sbt `crossProject` (Scala 3).

| Target | Artifact | Run as |
|---|---|---|
| `scafi3/jvm` | `scafi3-jvm.jar` (fat jar) | `java -jar scafi3-jvm.jar ...` |
| `scafi3/js-node` | `scafi3-js.mjs` (Scala.js ES module) | `node --expose-gc scafi3-js.mjs ...` |
| `scafi3/native` | `scafi3-native` (Scala Native, Immix, release-fast, thin LTO) | `./scafi3-native ...` |

## Build and test

Requirements: JDK 21+, sbt (the launcher boots the version in `project/build.properties`),
Node.js for the JS tests, and `clang`, `clang++` and `lld` for Scala Native (found on `PATH`, or
through the `LLVM_BIN`, `CLANG_PATH` and `CLANGPP_PATH` environment variables).

```sh
sbt test                              # unit tests on the JVM, Node.js and Scala Native
sbt scalafmtCheckAll scalafmtSbtCheck # formatting
./build.sh <out-dir>                  # scafi3-jvm.jar, scafi3-js.mjs, scafi3-native
```

The compiler is the linter: `-Werror` with `-Wunused:all`, `-Wvalue-discard` and
`-Wnonunit-statement`. ScaFi 3 is compiled with safer exceptions, which marks its API as
experimental, so the build also needs `-experimental`. Dependency versions are the top-level
`val`s of `build.sbt` and the plugin versions of `project/plugins.sbt`.

## Layout

`shared/src/main/scala/aggbench/scafi3`:

- `Cli` (mainargs), `Benchmark`, `Mode`, `Params` and `Topology` (upickle): inputs.
- `Sensors`: per-node readings; `DeviceContext`: the `ExchangeAggregateContext` of a round,
  also a `DistanceSensor` over the edge weights.
- `Programs`: the workloads, with the ScaFi 3 libraries (`evolve`, `share` via
  `sensorDistanceTo`, `neighborValues(...).min`, `align`, `branch`).
- `Network` + `Mailbox`: one `ScafiEngine` per device over an in-memory `NetworkManager`; what
  devices send in a step is delivered once every device has run (double buffering).
- `Wire`: `InMemory` (`Codables.forInMemoryCommunications`, used by `verify`, `timing` and
  `memory`) or `Cbor` (borer `BinaryCodable`s, used by `comm`); `Envelope`: the
  `(sender id, value tree)` pair encoded with `CodableInstances`, as by `scafi3-distributed`.
- `modes/`: `Verify`, `Timing`, `Memory`, `Comm`; `Report`: the printed JSON; `Runner`/`Main`:
  dispatch and exit codes.

Platform folders hold `PlatformProbes`, `TextFiles` (`jvm-native`, `js`) and `PlatformProcess`.

## Probes

| Probe | JVM | Node.js | Native |
|---|---|---|---|
| `wall()` | `System.nanoTime` | `process.hrtime.bigint()` | `System.nanoTime` (monotonic clock) |
| `cpu()` | `ThreadMXBean.getCurrentThreadCpuTime` | `process.threadCpuUsage()` (µs) | `clock_gettime(CLOCK_THREAD_CPUTIME_ID)` |
| `collect_garbage()` | `System.gc()` | `globalThis.gc()` | `System.gc()` (Immix) |
| `live_bytes()` | used heap (`MemoryMXBean`) | `heapUsed` | `null` |
| `allocated_bytes()` | `ThreadMXBean.getCurrentThreadAllocatedBytes` | `null` | `null` |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status` | `VmHWM` of `/proc/self/status` | `VmHWM` of `/proc/self/status` |

- `cpu()` is the CPU time of the thread running the rounds (JIT and GC threads excluded).
  `process.threadCpuUsage` needs Node.js 23.9 or later; on older versions `cpu_ns` is `null`.
- Node.js must run with `--expose-gc`: without it collections are skipped and `live_bytes` is
  `null` (the used heap would include garbage). V8 has no allocation counter.
- Immix only reports its heap size (`GC.getUsedHeapSize` is the mapped heap, not live data) and
  counts no allocations, so both memory probes are `null` on Scala Native.

## Notes and deviations

- `comm`: `bytes_to[k]` is the length of the CBOR envelope addressed to `neighbors[i][k]`,
  built from that neighbor's entry of the export (ScaFi 3 exports carry per-device overrides);
  `broadcastable` compares those bytes. The 4-byte length prefix added by the socket transport
  is not counted. `entries` and `max_depth` come from decoding the envelope sent to the first
  neighbor, so they describe what actually goes on the wire.
- `evolve` always uses the in-memory codec and its state is never serialized: `state_counter`
  sends empty value trees (`entries = 0`).
- `comm` with `--warmup-rounds 0`: nothing was sent, so every node reports zero entries and
  zero bytes.
- An unreadable or malformed topology file exits with `1`; malformed `--params` exits with `2`.
- borer is pinned to a newer release than the one `scafi3-distributed` was built with; the
  `comm` tests cover the library codecs on every platform.
