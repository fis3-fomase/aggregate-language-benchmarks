package aggbench.collektive.workload

/** Workloads of the suite. */
enum class Benchmark {
    NOOP,
    STATE_COUNTER,
    NBR_MIN,
    GRADIENT,
    CHANNEL,
    CALL_DEPTH,
    COMM_WIDTH,
    DOMAIN_BRANCH,
    VECTOR_PAYLOAD,
    ;

    /** Identifier used on the command line and in the conformance cases. */
    val id: String get() = name.lowercase()
}
