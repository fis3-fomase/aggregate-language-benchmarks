package aggbench.collektive.conformance

import aggbench.collektive.alignment.Profile
import aggbench.collektive.modes.verify
import aggbench.collektive.network.CborMessaging
import aggbench.collektive.topology.Topology
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Params
import aggbench.collektive.workload.Scenario
import aggbench.collektive.workload.Workload
import kotlin.test.Test
import kotlin.test.assertTrue
import kotlin.test.fail

class ConformanceTest {
    private val suite = ConformanceSuite.load()

    @Test
    fun noop() = assertConformance(Benchmark.NOOP)

    @Test
    fun stateCounter() = assertConformance(Benchmark.STATE_COUNTER)

    @Test
    fun nbrMin() = assertConformance(Benchmark.NBR_MIN)

    @Test
    fun gradient() = assertConformance(Benchmark.GRADIENT)

    @Test
    fun channel() = assertConformance(Benchmark.CHANNEL)

    @Test
    fun callDepth() = assertConformance(Benchmark.CALL_DEPTH)

    @Test
    fun commWidth() = assertConformance(Benchmark.COMM_WIDTH)

    @Test
    fun domainBranch() = assertConformance(Benchmark.DOMAIN_BRANCH)

    @Test
    fun vectorPayload() = assertConformance(Benchmark.VECTOR_PAYLOAD)

    @Test
    fun wireMessagingDeliversTheSameValues() =
        assertNoMismatch(
            Profile.entries.filter(Profile::serializable).flatMap { profile ->
                suite.cases.mapNotNull { case -> case.mismatch(profile) { scenario -> scenario.overTheWire(case.rounds) } }
            },
        )

    private fun assertConformance(benchmark: Benchmark) {
        val cases = suite.cases.filter { it.benchmark == benchmark.id }
        assertTrue(cases.isNotEmpty(), "no conformance case for ${benchmark.id}")
        assertNoMismatch(Profile.entries.flatMap { profile -> cases.mapNotNull { case -> case.mismatch(profile) } })
    }

    private fun assertNoMismatch(mismatches: List<String>) {
        if (mismatches.isNotEmpty()) {
            fail(mismatches.joinToString(separator = "\n"))
        }
    }

    private fun ConformanceCase.mismatch(
        profile: Profile,
        run: (Scenario) -> List<Double?> = { it.verify(rounds).results },
    ): String? {
        val workload = Workload(Benchmark.entries.single { it.id == benchmark }, Params.parse(params.toString()))
        val actual = run(Scenario(Topology.load(topologyPath), workload, profile))
        val matches = actual.size == expected.size && expected.zip(actual).all { (e, a) -> suite.tolerance.accepts(e, a) }
        return if (matches) null else "${profile.id}/$id: expected $expected but was $actual"
    }

    private fun Scenario.overTheWire(rounds: Int): List<Double?> {
        val network = network(CborMessaging(), profile.performanceProfile)
        repeat(rounds) { network.step() }
        return network.results.map { it.takeIf(Double::isFinite) }
    }
}
