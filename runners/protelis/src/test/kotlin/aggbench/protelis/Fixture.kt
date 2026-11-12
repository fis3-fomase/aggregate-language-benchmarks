package aggbench.protelis

import aggbench.protelis.topology.Topology
import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import aggbench.protelis.workload.Scenario
import aggbench.protelis.workload.Workload

/** Topologies of the shared conformance fixtures. */
enum class Fixture(
    private val id: String,
) {
    LINE("line_n10_s7"),
    ISOLATED("kreg_n4_k0_s7"),
    K_REGULAR("kreg_n16_k4_s7"),
    ;

    val topology: Topology by lazy { Topology.load("$SPEC_DIRECTORY/conformance/topologies/$id.json") }

    fun scenario(
        benchmark: Benchmark,
        params: Params = Params(),
    ): Scenario = Scenario(topology, Workload(benchmark, params))
}
