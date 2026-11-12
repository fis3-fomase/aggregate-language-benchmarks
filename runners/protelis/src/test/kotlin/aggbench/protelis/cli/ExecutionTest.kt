package aggbench.protelis.cli

import aggbench.protelis.SPEC_DIRECTORY
import aggbench.protelis.modes.FakeProbes
import aggbench.protelis.modes.Mode
import aggbench.protelis.modes.RoundPlan
import aggbench.protelis.output.CommOutput
import aggbench.protelis.output.MemoryOutput
import aggbench.protelis.output.RunnerOutput
import aggbench.protelis.output.TimingOutput
import aggbench.protelis.output.VerifyOutput
import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import aggbench.protelis.workload.Workload
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertIs

class ExecutionTest {
    private val topologyPath = "$SPEC_DIRECTORY/conformance/topologies/line_n10_s7.json"
    private val probes = FakeProbes(liveBytesReadings = listOf(0, 0), allocatedBytesReadings = listOf(0, 0))

    private fun run(
        mode: Mode,
        path: String = topologyPath,
    ): RunnerOutput {
        val plan = RoundPlan(warmupRounds = 2, measureRounds = 3, repetitions = 2)
        return execute(Invocation(path, Workload(Benchmark.GRADIENT, Params()), plan, mode), probes)
    }

    @Test
    fun verifiesTheResultsOfTheMeasureRounds() {
        val results = assertIs<VerifyOutput>(run(Mode.VERIFY)).results
        assertEquals(listOf(0.0, 1.0, 2.3), results.take(3))
    }

    @Test
    fun runsEveryOtherMode() {
        assertIs<TimingOutput>(run(Mode.TIMING))
        assertIs<MemoryOutput>(run(Mode.MEMORY))
        assertIs<CommOutput>(run(Mode.COMM))
    }

    @Test
    fun failsOnMissingTopologies() {
        assertFailsWith<Exception> { run(Mode.VERIFY, path = "$SPEC_DIRECTORY/missing.json") }
    }
}
