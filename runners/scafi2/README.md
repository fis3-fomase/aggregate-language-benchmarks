# ScaFi 2 runner

Runner of the [runner contract](../../docs/runner-contract.md) for
[ScaFi 2](https://scafi.github.io/) (`it.unibo.scafi:scafi-core`), written as one sbt
`crossProject` (JVM + Scala.js) cross-built for Scala 2.13 and Scala 3.

## Targets and artifacts

| Target | Artifact (`build.sh <out-dir>`) | Run with |
|---|---|---|
| `scafi2/jvm-scala2` | `scafi2-jvm-scala2.jar` (fat jar) | `java -jar scafi2-jvm-scala2.jar …` (JDK 21) |
| `scafi2/jvm-scala3` | `scafi2-jvm-scala3.jar` (fat jar) | `java -jar scafi2-jvm-scala3.jar …` (JDK 21) |
| `scafi2/js-scala2` | `scafi2-js-scala2.js` (CommonJS bundle) | `node --expose-gc scafi2-js-scala2.js …` |
| `scafi2/js-scala3` | `scafi2-js-scala3.js` (CommonJS bundle) | `node --expose-gc scafi2-js-scala3.js …` |

Node needs `--expose-gc` for the `timing` and `memory` modes (they collect garbage
before measuring); without it the runner fails with exit status 1 instead of skipping the
collection.

## Build and test

Requires JDK 21, an sbt launcher (the sbt version is pinned in
`project/build.properties`) and Node.js for the Scala.js tests and artifacts.

```sh
sbt +test                                  # JVM and Node, Scala 2.13 and 3
sbt scalafmtCheckAll scalafmtSbtCheck      # formatting
./build.sh <out-dir>                       # the four artifacts (SBT=<launcher> to override)
```

Compiler warnings are fatal (`-Werror` with `-Xlint`/`-Wunused`), so compiling is the
lint step. Dependency versions are top-level `val`s in `build.sbt`, plugin versions are in
`project/plugins.sbt`.

The unit tests check every case of `spec/conformance/cases.json`, the command line, the
JSON output, every mode (with fake probes), the export codec and the platform probes.

## Layout

`shared/src/main/scala/aggbench/scafi2/`:

| Package | Responsibility |
|---|---|
| `cli` | `mainargs` parsing and validation into `RunConfig` |
| `workload` | benchmark names and `--params` decoding (`ujson`) |
| `topology` | topology file decoding (`upickle`) |
| `programs` | ScaFi incarnation and one `AggregateProgram` per workload |
| `network` | sensors and the synchronous double-buffered network |
| `modes` | `verify`, `timing`, `memory`, `comm` and their reports |
| `comm` | binary export codec |
| `output` | single-line JSON rendering |
| `platform` | `Probes` interface; `HostFiles`, `Host`, `PlatformProbes` live in `jvm/` and `js/` |

## Framework notes

- Each round is `program.round(factory.context(id, exports, localSensors, nbrSensors))`.
  ScaFi 2 keeps a device's state in the export it produced in its previous round, so the
  `exports` map holds the device's own previous export next to its neighbours' ones.
  Exports travel in memory: nothing is serialized while timing.
- `weight(j)` is the standard `nbrRange` neighbour sensor. `foldhoodPlus` evaluates its
  expression on the device too, so the sensor also maps the device to itself (`0.0`).
- Mapping: `evolve` = `rep`, `share` = `share`, fold = `foldhood` + `nbr` (`foldhoodPlus`
  for the gradient), `align(k)` = `align(k)`, `branch` = `branch`.

## Wire format `scafi2-export-binary`

ScaFi 2 has no serializer, so `comm` encodes each export with this big-endian
`DataOutputStream` layout:

```text
message := sender:int32 entryCount:uint16 entry*
entry   := slotCount:uint16 slot* value          slots from the root to the leaf
slot    := 0x01 index:int32                      Nbr
         | 0x02 index:int32                      Rep
         | 0x03 index:int32 functionId:value     FunCall (branch)
         | 0x04 index:int32                      FoldHood
         | 0x05 key:value                        Scope (align)
value   := 0x01 float64                          any number
         | 0x02 uint8                            boolean
         | 0x03 uint16-length modified-UTF-8     string
         | 0x04 length:int32 float64*            vector of doubles
```

- Every number is a `float64`: Scala.js cannot tell an `Int` from an integral `Double`,
  and sizes must not depend on the platform.
- `entries` counts every export path, the root (program result) included; `max_depth` is
  the longest path in slots.
- A device broadcasts one export, so `bytes_to` repeats its size and `broadcastable` is
  always `true`.
- `FunCall` slots carry ScaFi's function identifier, the source position of `branch`
  inside the library (a long string), which dominates `domain_branch` messages.

## Probes

| Probe | JVM | Node.js |
|---|---|---|
| `wall()` | `System.nanoTime` | `process.hrtime.bigint()` |
| `cpu()` | `ThreadMXBean.getCurrentThreadCpuTime` | `process.threadCpuUsage()` (user + system; `null` before Node.js 23.9) |
| `collect_garbage()` | `System.gc()` | `globalThis.gc()` (`--expose-gc`) |
| `live_bytes()` | heap used (`MemoryMXBean`) | `process.memoryUsage().heapUsed` |
| `allocated_bytes()` | `ThreadMXBean.getCurrentThreadAllocatedBytes` | `null` (V8 has no exact counter) |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status` | `VmHWM` of `/proc/self/status` |

## Deviations and caveats

- CPU time is the one of the thread running the rounds: the JDK's process CPU time is
  computed with `times()` and only moves in 10 ms clock ticks.
- `allocated_bytes` on the JVM counts the main thread, which runs every round.
- `comm` with `--warmup-rounds 0`: no round has run, so every node reports
  `entries = 0`, `max_depth = 0` and zero bytes per neighbour.
- `System.gc()` must trigger a full collection: do not pass `-XX:+DisableExplicitGC` or
  `-XX:+ExplicitGCInvokesConcurrent`.
- Deep `call_depth` recurses on the call stack: the default JVM stack handles depths up
  to about 600 (Node more than 1000); larger depths need `-Xss`.
