package aggbench.collektive.workload

/** A [benchmark] instantiated with its [params]. */
data class Workload(
    val benchmark: Benchmark,
    val params: Params,
)
