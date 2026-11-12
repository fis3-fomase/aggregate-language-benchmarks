package aggbench.protelis.conformance

import aggbench.protelis.modes.verify
import aggbench.protelis.network.JavaStreamMessaging
import aggbench.protelis.topology.Topology
import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import aggbench.protelis.workload.Scenario
import aggbench.protelis.workload.Workload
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
    fun wireMessagingDeliversTheSameValues() {
        val mismatches = suite.cases.mapNotNull { case -> case.mismatch { scenario -> scenario.overTheWire(case.rounds) } }
        if (mismatches.isNotEmpty()) {
            fail(mismatches.joinToString(separator = "\n"))
        }
    }

    private fun assertConformance(benchmark: Benchmark) {
        val cases = suite.cases.filter { it.benchmark == benchmark.id }
        assertTrue(cases.isNotEmpty(), "no conformance case for ${benchmark.id}")
        val mismatches = cases.mapNotNull { case -> case.mismatch() }
        if (mismatches.isNotEmpty()) {
            fail(mismatches.joinToString(separator = "\n"))
        }
    }

    private fun ConformanceCase.mismatch(run: (Scenario) -> List<Double?> = { it.verify(rounds).results }): String? {
        val workload = Workload(Benchmark.entries.single { it.id == benchmark }, Params.parse(params.toString()))
        val actual = run(Scenario(Topology.load(topologyPath), workload))
        val matches = actual.size == expected.size && expected.zip(actual).all { (e, a) -> suite.tolerance.accepts(e, a) }
        return if (matches) null else "$id: expected $expected but was $actual"
    }

    private fun Scenario.overTheWire(rounds: Int): List<Double?> {
        val network = network(JavaStreamMessaging())
        repeat(rounds) { network.step() }
        return network.results.map { it.takeIf(Double::isFinite) }
    }
}
