package aggbench.collektive

import aggbench.collektive.alignment.Profile
import aggbench.collektive.topology.Topology
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Params
import aggbench.collektive.workload.Scenario
import aggbench.collektive.workload.Workload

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
        profile: Profile = Profile.DEFAULT,
    ): Scenario = Scenario(topology, Workload(benchmark, params), profile)
}
