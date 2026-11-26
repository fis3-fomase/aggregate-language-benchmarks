# Benchmark protocol

This document describes **what** the suite measures, **how** it measures it, and **why**
each choice was made. The implementation-level obligations of a runner are in
[`runner-contract.md`](runner-contract.md).

## 1. Goal and scope

The suite measures the **intrinsic per-round cost of an aggregate programming runtime**:
building neighbor fields, aligning computations across devices, keeping per-device state,
and producing the messages to exchange. It answers questions such as "how much does one
device round of a gradient cost in Collektive on the JVM vs. ScaFi 3 on Scala Native?",
"how does that cost grow with the neighborhood size, the call-stack depth or the size of
exchanged data?", and "how many bytes does each framework put on the wire?".

Out of scope: the *quality* of the computed fields (convergence speed, accuracy), network
effects (loss, latency, asynchrony), and distributed deployment.

## 2. Why no simulator

Aggregate programs are usually evaluated inside simulators (Alchemist, Mesa, VMAS, …).
Their event queues, spatial indexes and reactions dominate the runtime and differ from one
framework integration to another, so a simulator-based comparison mostly compares
simulators. Here every target executes **the same minimal synchronous, double-buffered
network** written directly against the framework's *round* API, over a topology computed
in advance. The only thing that changes between targets is the language runtime itself.

## 3. Systems under test

A **target** is a language × backend pair (`<language>/<backend>`): the same runner source
compiled/executed by a different toolchain (JVM, Kotlin/JS or Scala.js on Node.js,
Kotlin/Native, Scala Native, GCC, Clang, Rust native, WASI on Wasmtime, CPython,
free-threaded CPython, MicroPython). Targets are declared in [`targets.toml`](../targets.toml)
together with their calculus (FC, HOFC, XC) and runtime category (native-aot, managed-jit,
wasm, interpreted).

Comparing backends of the *same* runner isolates the cost of the platform; comparing
languages on the *same* platform (e.g. the five JVM targets) isolates the cost of the
language design and implementation.

Some frameworks also offer **performance profiles**: implementation choices exposed by their
public API, such as Collektive's `PerformanceProfile` (full token paths for simulation,
cryptographic or fast hashes for deployment, one hash per nesting level for low memory) or
Phyelds' path encodings (`compact` or readable `debug` paths). Profiles are declared per
language in `targets.toml` ([runner contract §1.1](runner-contract.md#11-performance-profiles))
and every target is measured once per profile. Each language marks one profile as its
**default**: the one used when languages are compared with each other. Comparing the profiles
of one target isolates the cost of the choices the framework leaves to its users.

## 4. Execution model

```text
round r, for each device i in ascending order:
    inbox_i  = messages produced by neighbors of i in round r-1
    (result_i, state_i, outbox_i) = program(i, sensors_i, state_i, inbox_i)
messages of round r are delivered at round r+1 (double buffering)
```

- **Synchronous and deterministic**: every device runs exactly once per round, in a fixed
  order, and sees exactly the messages of the previous round. Results are therefore
  reproducible bit-for-bit (up to floating-point summation order) and comparable across
  languages, which makes semantic verification possible (§7).
- **Round 1** has no messages: a device only sees itself. This is observable and checked.
- **Single-threaded**: parallelism would measure the scheduler and the number of cores,
  not the language. (The original suite ran free-threaded CPython with 4 workers; the
  `phyelds/cpython-ft` target now measures the overhead of the no-GIL interpreter alone.)
- **In-memory delivery**: messages travel through the cheapest path the framework's public
  API offers. If the API forces serialization (YAAIR), the target is flagged with
  `timing_includes_serialization` and the dashboard shows it.
- **Reset** discards all state and messages, so the next round behaves like round 1 of a
  fresh network, while reusing immutable inputs.

## 5. Workloads and experimental design

### 5.1 Canonical workloads

| Workload | Construct exercised | Why |
|---|---|---|
| `noop` | empty round | Fixed per-round overhead of the runtime (context creation, bookkeeping). Baseline for everything else. |
| `state_counter` | `evolve`/`rep` | Local state persistence without communication. |
| `nbr_min` | one `nbr` + fold | The elementary neighbor interaction: field construction, alignment, folding. |
| `gradient` | `share` + metric | The canonical self-stabilising building block (Bellman-Ford distance), with edge weights as a neighbor sensor. |
| `channel` | 3 composed stateful blocks | Composition: two gradients plus a gossip of the source–target distance, under distinct alignment scopes. Representative of real programs. |

### 5.2 Micro-axes (orthogonal sweeps)

Each axis varies **one structural factor** around a fixed baseline point (k-regular,
N = 256, k = 8 in the full suite), so that a slope can be attributed to that factor only.

| Axis | Factor | What it reveals |
|---|---|---|
| `neighborhood_degree` | k ∈ [0, 128] | Cost of building, aligning and folding fields as neighborhoods grow; k = 0 exercises empty neighborhoods. |
| `network_nodes` | N ∈ [16, 4096], k = 8 | Per-device cost should be flat; deviations expose cache effects, GC pressure, non-linear data structures. |
| `call_depth` | D ∈ [1, 64] nested alignment scopes | Cost of the alignment path representation: hashed traces (FCPP, Collektive digests, Phyelds compact) vs. explicit paths (ScaFi, YAAIR). |
| `comm_width` | W ∈ [1, 32] sibling exchanges | Export/outbox map insertion and lookup as the number of entries grows. |
| `domain_branch` | B ∈ [1, 16] domains via ⌈log₂B⌉ nested branches | Cost of branching (domain restriction) and of aligning only same-domain neighbors. |
| `vector_payload` | P ∈ [1, 4096] doubles per message | Crossover between DSL overhead and raw data movement/serialization. |

### 5.3 Topologies

Topologies are generated **once by the orchestrator**, written as JSON and given to every
runner, so all targets run on identical graphs.

- `k_regular` (default): circulant graph, each node linked to its ⌊k/2⌋ nearest nodes on
  each side, plus the antipodal node for odd k. It gives an **exact, controllable degree**
  without randomness, so degree is a clean experimental factor.
- `line`: maximal diameter, used to observe propagation (and in verification).
- `torus_grid`: 4- or 8-neighbor grids, for spatial-like layouts.

Edge weights are deterministic in [1.0, 1.8] (they make the gradient non-trivial); node 0
is the source and node N/2 the target.

## 6. Measurement modes

Every (point, target) pair is measured in **three separate, fresh processes**, one per mode,
so that instrumentation never pollutes timing and a failure in one mode does not lose the
others.

### 6.1 Timing

```text
cold  = time(first step of the process)
warm-up: W' - 1 more steps, W' = max(W, ceil(warmup_node_rounds / N))
repeat M times:
    reset; step; step                 # fresh state, inboxes primed
    collect garbage                   # outside the timed window
    time R steps                      # one sample
```

- **Cold round**: the very first round includes class loading, JIT/interpreter start-up
  and lazy initialisation — relevant for short-lived or embedded deployments.
- **Warm-up in node-rounds**: JIT compilers trigger on invocation counts, so warm-up is
  expressed as a minimum amount of *work*; a fixed round count would warm a 16-node network
  250× less than a 4096-node one.
- **Reset before each repetition**: every sample measures the same rounds of the same
  evolution (e.g. gradient still propagating), so samples are identically distributed.
- **GC collected before, never disabled**: garbage collection is part of the cost of a
  managed runtime and must be paid inside the window; collecting before each repetition
  only removes garbage left by the previous one. (The original suite disabled the GC for
  CPython only, which biased that comparison.)
- **Checksum**: the sum of all finite results is printed, so optimisers cannot elide work.

### 6.2 Memory

```text
collect; base = live heap
build network; W steps; collect; retained = live heap - base
a0 = allocated; R steps; allocated = allocated - a0
peak = VmHWM of /proc/self/status
```

Instrumented allocators (C++, Rust) live in separate builds used only for this mode.

### 6.3 Communication

After W steps, the runner serializes the messages produced in the last round with the
**framework's own wire format** and reports, per device, the number of value entries, the
longest alignment path, the size of the message to each neighbor and whether those
messages are byte-identical (broadcastable).

## 7. Semantic equivalence (correctness gate)

A performance comparison is meaningless if targets compute different things. Before any
measurement:

1. The workloads are specified as executable Python
   ([`oracle.py`](../orchestrator/src/aggbench/oracle.py)).
2. The oracle generates **golden fixtures** ([`spec/conformance`](../spec/conformance)):
   14 workload variants × 4 topologies = 56 cases (regular, odd degree with antipodal
   links, a long line, isolated nodes), with expected per-device results.
3. Every runner checks all 56 cases in its **own unit tests** and `aggbench verify`
   replays them end-to-end through every target's command line (CI gate).

Fixtures deliberately use few rounds, so values are **not converged**: transient values
pin down round-1 behaviour, double buffering, the inclusion of the device's own value, and
branch alignment, which a fixpoint would hide.

## 8. Metrics and why they were chosen

All metrics are normalised by the orchestrator (runners report raw totals), once, for every
language.

| Metric | Definition | Why |
|---|---|---|
| `wall_ns_per_node_round` | wall time of R rounds / (N·R), over M samples: median, IQR, p95, min, max | **Primary metric**. Per node-round normalisation makes points with different N, R comparable and maps directly to "cost of one device round". The median is robust to GC pauses and interrupts; the IQR shows stability; p95 shows tails. |
| `cpu_ns_per_node_round` | CPU time of the thread running the rounds, same normalisation | `wall − cpu` is the time the benchmark thread did not run: preemption by JIT/GC threads or stop-the-world pauses (on a pinned core), or other processes. Thread time is used because process-wide counters are too coarse on some platforms (10 ms ticks on the JVM). `null` when not measurable (never replaced by wall time). |
| `cold_round_ns_per_node` | first round of the process / N | Start-up cost: matters for short-lived processes, serverless and embedded devices; separates AOT from JIT targets. |
| `node_rounds_per_second` | 10⁹ / median | The same information as throughput, easier to read. |
| `peak_rss_mib` | peak resident set (`VmHWM`) of the runner process, read by the runner itself | Total footprint including the runtime itself — the deployability question for constrained devices. Not taken from `ru_maxrss` of the child: Linux carries the parent's resident set at `fork` into it, so every runner smaller than the orchestrator would report the orchestrator's size. |
| `retained_bytes_per_node` | live heap growth after warm-up and full GC / N | Steady-state memory per device (state + exports): what scales with N. |
| `alloc_bytes_per_node_round` | bytes allocated in R rounds / (N·R) | Allocation churn, i.e. GC pressure: often explains timing differences among managed runtimes. Only where exactly measurable. |
| `export_entries_mean`, `export_max_depth` | value entries per message, longest alignment path | Structural size of the messages, independent of the encoding; depth exposes the path representation (`null` where paths are hashed). |
| `packet_bytes_per_node_mean` | bytes a device transmits per round (one broadcast, or one unicast per neighbor) | Bandwidth/energy proxy of a real deployment. Depends on the framework's whole wire stack, not just the language. |
| `delivered_bytes_per_link_mean`, `total_bytes_per_round` | bytes received per directed link, and in the whole network | Network load; `null` per link when there are no links. |
| `anisotropic_ratio` | fraction of devices whose messages differ per neighbor | XC languages can send different values to different neighbors: this explains why their packets cost more and whether broadcast is possible. |

Aggregations:

- **Geometric mean** across the canonical workloads ranks targets: it is the correct mean
  for ratios (scale-invariant: the ranking does not depend on which workload is fastest).
- **Relative slowdown** = geometric mean / best geometric mean.

Metrics considered and **rejected**:

- *RAPL energy*: package-wide (includes other processes), root-only on recent kernels, and
  — measured around the whole process — dominated by start-up. Not attributable to the
  measured window without runner cooperation; left as future work.
- *Rounds to convergence*: a property of the algorithm, identical across languages by
  construction (§7).
- *Estimated memory* (e.g. peak deltas, `sizeof`): replaced by `null`; a missing value is
  better than an incomparable one.

## 9. Statistical treatment and environment

- One process per (point, target, mode); M repetitions inside the timing process.
- Records keep all samples, so further statistics can be computed offline.
- Targets are interleaved at each experiment point, which spreads slow drifts (thermal
  throttling, background activity) across targets instead of penalising one.
- Recommended set-up: pin the container to an isolated core (`./bench run --cpuset 2`),
  disable turbo/frequency scaling, keep the machine idle. Every record stores CPU model,
  affinity, memory, OS, container flag and the git revision.

## 10. Threats to validity

| Threat | Mitigation |
|---|---|
| JIT not at steady state for small N | Warm-up budget in node-rounds; samples kept for inspection. |
| GC timing makes samples noisy | GC collected before each repetition; median and IQR. |
| Different wire formats | Comm metrics compare whole stacks; structural metrics (entries, depth) are format-independent. ScaFi 2 has no serializer: a documented compact encoding is used. |
| Serialization forced in timing (YAAIR) | Flag in `targets.toml` and in records. |
| Unobservable quantities (hashed paths in FCPP, no allocation counter on V8/CPython) | Reported as `null`, never estimated. |
| Node.js needs `--expose-gc` to collect between repetitions | Part of the target command line, identical for every JS target. |
| Peak RSS of managed runtimes depends on the visible CPUs (GC, JIT and compiler threads) | Campaigns run on a fixed `--cpuset`; compare only runs with the same one (the affinity is in every record). |
| Hidden runtime state (Wasmtime's compilation cache) | Disabled in the target command line, together with parallel compilation. |
| Container overhead | CPU-bound single-threaded workload; RSS is per-process. |

## 11. Reproducibility and updates

- One container image builds all targets ([`Containerfile`](../Containerfile)).
- Versions are pinned **in each runner's native manifest** (`pyproject.toml` + `uv.lock`,
  Gradle version catalog, `build.sbt`, `Cargo.toml` + `Cargo.lock`, `CMakeLists.txt`);
  Renovate updates them with its native managers and records report the version actually
  pinned.
- CI rebuilds the image, checks that the fixtures match the oracle, runs `aggbench verify
  --strict` on every target and a reduced smoke suite.
- Results are JSON lines following
  [`measurement-record.schema.json`](../spec/schemas/measurement-record.schema.json).

## 12. Adding a language or backend

1. Implement the runner following [`runner-contract.md`](runner-contract.md), test-first
   against `spec/conformance/cases.json`.
2. Provide `runners/<lang>/build.sh <out-dir>` and a `README.md`.
3. Declare the language and its targets in `targets.toml` (with the manifest that pins
   the framework version).
4. Add the build stage to the `Containerfile`.
5. `aggbench verify --targets <lang>/<backend> --strict` must pass.
