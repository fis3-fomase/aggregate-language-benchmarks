package aggbench.collektive.modes

import aggbench.collektive.Fixture
import aggbench.collektive.output.TimingSample
import aggbench.collektive.workload.Benchmark
import kotlin.test.Test
import kotlin.test.assertEquals

class TimingTest {
    private val scenario = Fixture.LINE.scenario(Benchmark.STATE_COUNTER)
    private val devices = Fixture.LINE.topology.nodes
    private val plan = RoundPlan(warmupRounds = 4, measureRounds = 5, repetitions = 3)

    @Test
    fun takesOneSamplePerRepetitionFromTheClockDifferences() {
        val output = scenario.timing(plan, FakeProbes(tick = 10))
        assertEquals(10, output.coldRoundNanos)
        assertEquals(List(plan.repetitions) { TimingSample(wallNanos = 20, cpuNanos = 20) }, output.samples)
    }

    @Test
    fun reportsMissingCpuTimeAsNull() {
        val output = scenario.timing(plan, FakeProbes(cpuAvailable = false))
        assertEquals(List(plan.repetitions) { null }, output.samples.map { it.cpuNanos })
    }

    @Test
    fun collectsGarbageBeforeEachWindow() {
        val probes = FakeProbes()
        scenario.timing(plan, probes)
        val window = listOf("gc", "wall", "cpu", "wall", "cpu")
        assertEquals(listOf("wall", "wall") + List(plan.repetitions) { window }.flatten(), probes.calls)
    }

    @Test
    fun sumsTheChecksumOfColdWarmupAndMeasuredRounds() {
        val output = scenario.timing(plan, FakeProbes())
        val warmupRounds = (1..plan.warmupRounds).sum()
        val primedRounds = (3 until 3 + plan.measureRounds).sum()
        assertEquals((devices * (warmupRounds + plan.repetitions * primedRounds)).toDouble(), output.checksum)
    }
}
