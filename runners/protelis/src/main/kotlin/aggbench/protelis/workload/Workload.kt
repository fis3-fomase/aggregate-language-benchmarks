package aggbench.protelis.workload

/** A [benchmark] together with its structural [params]. */
data class Workload(
    val benchmark: Benchmark,
    val params: Params = Params(),
)
