package aggbench.collektive.workload

/** Workloads of the suite. */
enum class Benchmark {
    NOOP,
    ;

    /** Identifier used on the command line and in the conformance cases. */
    val id: String get() = name.lowercase()
}
