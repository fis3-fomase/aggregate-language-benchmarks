# Runner contract

A **runner** is the per-language program that executes the benchmark workloads. One
runner per language may be built for several **targets** (`<language>/<backend>`, e.g.
`scafi3/jvm`, `scafi3/js-node`, `scafi3/native`). The orchestrator treats every target as
a black box that honours this contract, so anything not written here is up to the runner.

Keywords **MUST**, **MUST NOT**, **SHOULD** follow RFC 2119. The rationale for the rules
is in [`protocol.md`](protocol.md).

## 1. Command line

```text
<runner> --topology <file.json> --benchmark <name> --params <json-object>
         --warmup-rounds <W> --measure-rounds <R> --repetitions <M>
         --mode <verify|timing|memory|comm> [--profile <id>]
```

| Flag | Meaning |
|---|---|
| `--profile` | Performance profile of §1.1; only for languages that declare profiles. |
| `--topology` | Path of a topology file ([schema](../spec/schemas/topology.schema.json)). |
| `--benchmark` | One of the workloads of §4. |
| `--params` | JSON object with the workload parameters of §4 (default `{}`). |
| `--warmup-rounds` | `W >= 0`: rounds executed before measuring. |
| `--measure-rounds` | `R >= 1`: rounds per measured sample (rounds to run in `verify`). |
| `--repetitions` | `M >= 1`: number of timing samples (ignored by other modes). |
| `--mode` | Measurement protocol of §5. |

- Exactly **one JSON object** is printed on **stdout**, on a single line, after all the
  work is done. Diagnostics go to **stderr**.
- Exit code `0` on success, `2` on usage errors (unknown or repeated flag, unknown
  benchmark or mode, malformed or non-integer `--params`), `1` on any other failure,
  including a missing or malformed topology file.
- The runner MUST NOT need any other input (no environment variables, no network).

### 1.1 Performance profiles

Some frameworks let the application choose, through their public API, among implementations
with different trade-offs (e.g. how alignment paths are represented and hashed). A runner
exposes each such choice as a **profile**, declared for its language in `targets.toml`:

```toml
[languages.<language>.profiles.<id>]       # id: [a-z0-9-]+, stable across releases
display_name = "Low memory, fast hash"
description = "PerformanceProfile.ForDeployment.LowMemory.Fast: one Murmur3 hash per level"
default = true                             # exactly one profile per language
modes = ["timing", "memory"]               # optional: measurement modes that apply (default all)
```

- The orchestrator measures every target of the language once per profile, and passes
  `--profile <id>` explicitly on every invocation, the default profile included. Languages
  without profiles never receive the flag.
- Without `--profile` the runner uses the profile declared `default`; an unknown profile is a
  usage error (exit code `2`).
- A profile is a configuration the framework offers to its users, applied in **every** mode,
  never benchmark-specific tuning. It MUST NOT change the semantics: every profile passes every
  conformance case.
- In `timing` and `memory` the profile keeps the cheapest delivery of §3 (in-memory when the
  API allows it): only the framework internals the profile selects change.
- In `comm` the messages are serialized with the profile's own representation, and
  `wire_format` names it when it changes the bytes (e.g. `collektive-cbor-low-memory-fast`).
  A profile whose messages cannot be serialized leaves `comm` out of its `modes`; asked for
  `comm` anyway, the runner exits with code `2`.

## 2. Inputs

### Topology

`nodes`, `sources`, `targets`, `neighbors[i]` (sorted ascending, no self loops, symmetric)
and `weights[i][k]` (weight of the edge `i — neighbors[i][k]`, symmetric, in
`[1.0, 1.8]`). Device identifiers are the node indices `0 .. nodes-1`.

### Parameters

| Key | Used by | Default |
|---|---|---|
| `depth` | `call_depth` | 8 |
| `width` | `comm_width` | 4 |
| `branches` | `domain_branch` | 4 |
| `payload_len` | `vector_payload` | 1 |

Values lower than 1 are clamped to 1. Unknown keys are a usage error.

### Sensors

Computed once per node when the network is built (never inside the timed window):

| Sensor | Value for node `i` |
|---|---|
| `uid` | `i` |
| `is_source` | `i ∈ sources` |
| `is_target` | `i ∈ targets` |
| `weight(j)` | `weights[i][k]` where `neighbors[i][k] = j` (a neighbor field) |
| `payload` | `P = payload_len` doubles, `payload[x] = (i + 1) + 0.001 · x` |

## 3. Execution model

The runner implements a **synchronous, double-buffered network** directly on top of the
framework's round API — no simulator, no scheduler, no spatial index.

```text
step():
    for i in 0 .. N-1 (ascending):
        inbox_i  = { j -> outbox_prev[j] | j ∈ neighbors[i], outbox_prev[j] exists }
        (result_i, state_i, outbox_i) = round(program, i, sensors_i, state_i, inbox_i)
    outbox_prev = outbox            # delivered only at the next step
    return Σ result_i over finite results          # the step checksum
reset():
    drop every state and outbox: the next step behaves like round 1 of a fresh network
```

- In round 1 nobody has sent anything: a node only sees its own value.
- A node's own previous value reaches it through the framework's own state mechanism
  (e.g. `share`/`exchange` semantics), not through the inbox.
- Messages MUST be delivered through the cheapest path the framework's public API offers
  (in-memory, no serialization). If the API forces serialization, keep it and report it
  (`timing_includes_serialization = true` in `targets.toml`).
- `reset()` MAY reuse immutable data (topology, sensors, compiled programs).
- Execution is **single-threaded**.

## 4. Workloads

Pseudo-code in a framework-neutral aggregate notation. `nbrs` excludes the device itself;
`min` over an empty set is `+∞`. The executable specification is
[`orchestrator/src/aggbench/oracle.py`](../orchestrator/src/aggbench/oracle.py); the golden
values are in [`spec/conformance/cases.json`](../spec/conformance/cases.json).

```text
noop()            = 0.0
state_counter()   = evolve(0, c -> c + 1)                     # rounds executed so far
nbr_min()         = min over self ∪ nbrs of nbr(uid)
gradient()        = metric(is_source)
metric(src)       = share(+∞) { d -> src ? 0.0 : min over j ∈ nbrs of d[j] + weight(j) }
channel()         = d_src = align("g_src") { metric(is_source) }
                    d_dst = align("g_dst") { metric(is_target) }
                    local = is_target ? d_src : +∞
                    d_bet = align("g_bet") { share(+∞) { f -> min(local, min over self ∪ nbrs of f) } }
                    finite(d_bet) && d_src + d_dst <= d_bet + 0.5 ? 1.0 : 0.0
call_depth(D)     = nested(D, uid)
nested(d, v)      = d <= 1 ? (min over self ∪ nbrs of nbr(v)) + 1
                           : align("d") { nested(d - 1, v) } + 1
comm_width(W)     = Σ_{k=0}^{W-1} align(k) { min over self ∪ nbrs of nbr(uid · 100 + k) }
domain_branch(B)  = tree(ceil(log2 B), uid mod B, uid)
tree(l, p, v)     = l == 0 ? min over aligned self ∪ nbrs of nbr(v)
                           : branch(bit(p, l - 1)) { tree(l - 1, p, v) } else { tree(l - 1, p, v) }
vector_payload(P) = acc = Σ over self ∪ nbrs of nbr(payload)  (component-wise)
                    acc[0] + acc[P - 1]
```

Implementation rules:

- Use the **idiomatic primitive** of the framework for each construct; the table below is
  the mapping used so far. What matters for comparability is the *structure*: `call_depth`
  MUST open `D` nested alignment scopes, `comm_width` MUST perform `W` independent
  exchanges under distinct alignment keys, `domain_branch` MUST go through
  `ceil(log2 B)` nested *real* branches (so that differently-partitioned neighbors are not
  aligned), `channel` MUST compose three independent stateful blocks.
- Both arms of `tree` call the same function on purpose: only the branch alignment
  separates the domains.
- `vector_payload` MUST exchange the whole vector (not a digest of it).
- Beware of implicit alignment: in XC languages that align `if` arms (Collektive), a
  neighbor field read *inside* an arm only contains the neighbors that took the same arm.
  Compute neighbor aggregates before branching unless the branch is the point (as in
  `domain_branch`). Likewise, self-recursive aggregate functions may be aligned
  differently by different runtimes of the same language (Phyelds on CPython vs.
  MicroPython): the conformance cases catch this.

| Construct | Phyelds | Collektive | ScaFi 2 | ScaFi 3 | FCPP | YAAIR | Protelis |
|---|---|---|---|---|---|---|---|
| `evolve` | `remember_and_evolve` | `evolve` | `rep` | `evolve` | `old` | `repeat` | `rep` |
| `share` | `exchange` | `share` | `share` | `share` | `nbr(CALL, init, f)` | `share` | `share` |
| `nbr` + fold | `neighbors(v).min(...)` | `neighboring(v)` | `foldhood` + `nbr` | `neighborValues` | `nbr` + `min_hood` | `neighboring` | `foldMin` / `foldHoodPlusSelf` + `nbr` |
| `align(k)` | `with align(k)` | `alignedOn(k)` | `align(k)` | `align(k)` | function call / `LOOP` / `split` | `branch(true, …)` | function call / `Tuple.map` |
| `branch` | `if` (AST projection) | `if` (compiler plugin) | `branch` | `branch` | `split` | `branch` | `if` |

## 5. Modes

All modes build the network from scratch in the same process. Only `step()` calls run
inside timed windows.

### `verify`

Run `R` steps on a fresh network, print the results of the last round:

```json
{"mode": "verify", "results": [0.0, 1.3, null]}
```

Non-finite results are encoded as `null`.

### `timing`

```text
t = wall(); checksum = step(); cold_round_ns = wall() - t     # very first round of the process
repeat W - 1 times: checksum += step()                         # warm-up (JIT, caches)
repeat M times:
    reset(); step(); step()                                    # fresh state, inboxes primed
    collect_garbage()                                          # outside the timed window
    w0 = wall(); c0 = cpu()
    repeat R times: checksum += step()
    samples += { wall_ns: wall() - w0, cpu_ns: cpu() - c0 }
```

```json
{"mode": "timing", "cold_round_ns": 81234,
 "samples": [{"wall_ns": 1203345, "cpu_ns": 1201110}], "checksum": 4312.5}
```

- Times are **integer nanoseconds for the whole window** (N nodes × R rounds): the
  orchestrator normalises them.
- `wall()` is a monotonic clock. `cpu()` is the CPU time (user + system) **of the thread
  executing the rounds**, with sub-microsecond resolution; if the platform cannot provide
  it, `cpu_ns` is `null` — never a copy of wall time. (Process-wide counters are not
  allowed: on the JVM they advance in 10 ms ticks.)
- The garbage collector MUST NOT be disabled or tuned by the runner.
- The checksum MUST be printed: it keeps compilers from eliding the work.

### `memory`

```text
collect_garbage(); base = live_bytes()
build network; repeat W times: step()
collect_garbage(); retained = live_bytes() - base
a0 = allocated_bytes(); repeat R times: step(); allocated = allocated_bytes() - a0
peak = peak_rss_kib()
```

```json
{"mode": "memory", "retained_bytes": 812345, "allocated_bytes": 12800000, "peak_rss_kib": 41236}
```

- `live_bytes()`: bytes currently allocated by the program's heap.
- `allocated_bytes()`: cumulative bytes allocated since process start (monotonic).
- Either is `null` when the runtime cannot measure it **exactly**; estimates are not
  allowed. Instrumented allocators MAY live in a separate build used only for this mode
  (`memory_command` in `targets.toml`).
- `peak_rss_kib()`: the `VmHWM` line of `/proc/self/status` (peak resident set of the
  runner's own process, in KiB), or `null` where `/proc` is not readable. It is read by the
  runner because the kernel's `ru_maxrss` of a child includes the resident set of the
  parent at `fork` time, which would hide every runner smaller than the orchestrator.

### `comm`

Run `W` steps (the orchestrator always passes `W >= 1`), then describe the messages
produced in the last round, node by node:

```json
{"mode": "comm", "wire_format": "scafi3-borer-cbor",
 "nodes": [{"entries": 3, "max_depth": 2, "bytes_to": [57, 57, 57, 57], "broadcastable": false}]}
```

- `bytes_to[k]`: size in bytes of the message node `i` sends to `neighbors[i][k]`,
  serialized with the **framework's own wire format** (envelope and sender id included).
  Frameworks without a serializer use a documented compact binary encoding.
  Broadcast-only frameworks repeat the same size for every neighbor.
- `broadcastable`: `true` when the serialized messages to all neighbors are
  **byte-identical** (one broadcast suffices), `false` when they differ in content (the
  node must unicast). Compare the bytes, not the sizes. Always `true` for broadcast-only
  frameworks and for nodes without neighbors.
- `entries`: number of value entries (alignment paths carrying a value) in the message
  sent to the first neighbor (or the message that would be broadcast, if none).
- `max_depth`: longest alignment path, in tokens. `null` when paths are hashed and the
  depth is not observable. Structure MAY be inspected with a debug path representation,
  as long as `bytes_to` comes from the production one.
- `wire_format`: stable identifier `<framework>-<encoding>`.

## 6. Platform probes

| Probe | Must be | Examples |
|---|---|---|
| `wall()` | monotonic, ns | `System.nanoTime`, `process.hrtime.bigint`, `perf_counter_ns`, `steady_clock`, `Instant` |
| `cpu()` | CPU time of the measuring thread, ns, or unavailable | `CLOCK_THREAD_CPUTIME_ID`, `ThreadMXBean.getCurrentThreadCpuTime`, `process.threadCpuUsage`, `thread_time_ns` |
| `collect_garbage()` | full collection, or no-op without GC | `System.gc`, `globalThis.gc` (`--expose-gc`), `gc.collect`, `GC.collect` |
| `live_bytes()` | exact live heap bytes, or unavailable | used heap after GC, `heapUsed`, `tracemalloc`, `gc.mem_alloc`, counting allocator |
| `allocated_bytes()` | exact cumulative allocation, or unavailable | `ThreadMXBean.getCurrentThreadAllocatedBytes`, counting allocator |
| `peak_rss_kib()` | `VmHWM` of `/proc/self/status`, or unavailable | read the file with the runtime's file API (on WASI through the preopened `/`) |

## 7. Engineering requirements

- **Tests first.** Every runner has unit tests that load
  `spec/conformance/cases.json` and check `verify` results for every case, plus tests for
  argument parsing and for the shape of every mode's output. Multiplatform runners run
  the tests on every platform their build tool can execute.
- **Small modules** with a single responsibility, e.g. `cli`, `topology`, `sensors`,
  `programs`, `network`, `modes/*`, `probes`, `output`.
- **Idiomatic tooling**: the language's standard build tool, test framework, formatter,
  linter and JSON/CLI libraries; no hand-written JSON parsers.
- **Pinned dependencies** in the native manifest (`pyproject.toml` + `uv.lock`,
  `gradle/libs.versions.toml`, `build.sbt`, `Cargo.toml` + `Cargo.lock`,
  `CMakeLists.txt`), so that Renovate can update them.
- A `build.sh <out-dir>` script builds every artifact of the runner with fixed names and a
  `README.md` documents targets, artifacts and deviations from this contract.
