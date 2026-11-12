package aggbench.collektive.modes

import aggbench.collektive.Fixture
import aggbench.collektive.output.MemoryOutput
import aggbench.collektive.workload.Benchmark
import kotlin.test.Test
import kotlin.test.assertEquals

class MemoryTest {
    private val scenario = Fixture.LINE.scenario(Benchmark.GRADIENT)
    private val plan = RoundPlan(warmupRounds = 3, measureRounds = 4, repetitions = 1)

    @Test
    fun reportsLiveBytesRetainedByTheNetworkAndBytesAllocatedByTheMeasuredRounds() {
        val probes =
            FakeProbes(
                liveBytesReadings = listOf(1_000, 1_250),
                allocatedBytesReadings = listOf(10_000, 14_000),
                peakRss = 4_096,
            )
        assertEquals(MemoryOutput(retainedBytes = 250, allocatedBytes = 4_000, peakRssKib = 4_096), scenario.memory(plan, probes))
    }

    @Test
    fun collectsGarbageBeforeReadingLiveBytes() {
        val probes = FakeProbes(liveBytesReadings = listOf(0, 0), allocatedBytesReadings = listOf(0, 0))
        scenario.memory(plan, probes)
        assertEquals(listOf("gc", "live", "gc", "live", "allocated", "allocated", "peak"), probes.calls)
    }

    @Test
    fun reportsUnmeasurableQuantitiesAsNull() {
        val probes = FakeProbes(liveBytesReadings = listOf(null, null), allocatedBytesReadings = listOf(null, null))
        assertEquals(MemoryOutput(retainedBytes = null, allocatedBytes = null, peakRssKib = null), scenario.memory(plan, probes))
    }
}
