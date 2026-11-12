# Protelis runner

Runner of the benchmark suite for [Protelis](https://protelis.github.io/) (`org.protelis:protelis`),
implementing [`docs/runner-contract.md`](../../docs/runner-contract.md) on the JVM.

| Target | Artifact | Run with |
|---|---|---|
| `protelis/jvm` | `protelis-jvm.jar` (fat jar, JVM 21) | `java -jar protelis-jvm.jar …` |

## Build and test

Requires JDK 21 and network access for Gradle to fetch dependencies on first build.

```sh
./gradlew test ktlintCheck   # unit and conformance tests, formatting and lint
./gradlew ktlintFormat       # apply the formatting
./build.sh <out-dir>         # build protelis-jvm.jar into <out-dir>
```

Versions live in `gradle/libs.versions.toml`; `*.lockfile` pin the resolved dependencies
(refresh with `./gradlew test assembleRunners ktlintCheck --write-locks`).

## Layout

- `src/main/resources/aggbench/`: the benchmark workloads written in the Protelis DSL (`.pt`),
  sharing reusable building blocks in `common.pt`.
- `src/main/kotlin/aggbench/protelis/`: `cli` (Clikt command, mode dispatch), `topology`,
  `workload` (benchmarks, parameters, scenarios), `sensors`, `programs` (`.pt` module loader and
  bit helpers), `network` (`DeviceContext`, synchronous double-buffered `ProtelisVM` loop and
  message delivery), `modes`, `probes`, `output` (`kotlinx.serialization` JSON).

## Language mapping

- `evolve` = `rep`, `share` = `share`, fold = `foldMin` / `foldHoodPlusSelf` + `nbr`,
  `branch` = `if`, multiplexing = `mux`.
- Function calls and `Tuple.map(self, …)` push alignment frames onto `ExecutionContext`:
  `call_depth` recurses `D` times through `nested`, `comm_width` maps over `0 .. W-1` so each
  exchange runs in its own sibling frame, and `vector_payload` folds whole Protelis `Tuple`s with
  component-wise `+`.
- `DeviceContext` implements `SpatiallyEmbeddedDevice<Double>`: `nbrRange()` calls `buildField`
  with the device identifier and resolves edge weights from pre-computed `Sensors`.

## Messaging

- `verify`, `timing`, `memory`: in-memory delivery (`InMemoryMessaging`,
  `DefaultTimeEfficientCodePath`): export maps are passed by reference, nothing is serialized.
- `comm`: Protelis's networked wire format, `protelis-java-serialization`: SHA-256 hashed code
  paths (`HashingCodePathFactory(Hashing.sha256())`) in a `Map<DeviceUID, Map<CodePath, Any>>`
  envelope encoded with `ObjectOutputStream` and decoded with `ObjectInputStream` on reception.
  Protelis broadcasts one export per device, so `bytes_to` repeats the packet size for every
  neighbor and `broadcastable` is always `true`. `FrameCountingCodePathFactory` records the
  call-stack frame count of each `CodePath` before hashing to report `max_depth`.

## Probes

| Probe | JVM |
|---|---|
| `wall()` | `System.nanoTime` |
| `cpu()` (thread) | `ThreadMXBean.currentThreadCpuTime` |
| `collect_garbage()` | `System.gc` |
| `live_bytes()` | used heap (`MemoryMXBean`) |
| `allocated_bytes()` | `ThreadMXBean.currentThreadAllocatedBytes` |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status` |

## Deviations and quirks

- Protelis `.pt` modules are parsed once via `ProtelisLoader` when the scenario is created,
  outside timed windows and before the `memory` baseline: `retained_bytes` measures the
  steady-state `N`-device network (`ProtelisVM`s, contexts, stored state and exports) rather than
  Xtext/Guice parser singletons, while `peak_rss_kib` captures the full process footprint.
- Protelis enforces Field Calculus variable restriction (`[E-FLD]`): reading a `Field` variable
  adds a 1-byte alignment entry to the export and projects the field onto the active domain.
  `distanceTo` therefore uses `mux` instead of `if` so non-source nodes still observe source
  distances, and `gradient` exports carry three entries (`share`, `d` projection, `nbrRange`).
- `rep` (`state_counter`) stores state locally and produces an empty export map (`entries = 0`);
  in `comm`, when at least one round ran (`--warmup-rounds >= 1`), `bytes_to` reflects the
  serialized empty envelope, whereas `--warmup-rounds 0` reports 0 entries, depth 0 and 0 bytes.
- Eclipse EMF/Xtext dependencies each ship a root `plugin.properties` resource; the Shadow JAR
  merges them via `PropertiesFileTransformer`.
