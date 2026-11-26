package aggbench.collektive.cli

import aggbench.collektive.SPEC_DIRECTORY
import aggbench.collektive.alignment.Profile
import aggbench.collektive.modes.FakeProbes
import aggbench.collektive.modes.Mode
import aggbench.collektive.modes.RoundPlan
import aggbench.collektive.output.CommOutput
import aggbench.collektive.output.MemoryOutput
import aggbench.collektive.output.RunnerOutput
import aggbench.collektive.output.TimingOutput
import aggbench.collektive.output.VerifyOutput
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Params
import aggbench.collektive.workload.Workload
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
        profile: Profile = Profile.DEPLOYMENT_FAST,
    ): RunnerOutput {
        val plan = RoundPlan(warmupRounds = 2, measureRounds = 3, repetitions = 2)
        return execute(Invocation(path, Workload(Benchmark.GRADIENT, Params()), plan, mode, profile), probes)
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
    fun runsWithTheRequestedProfile() {
        val output = assertIs<CommOutput>(run(Mode.COMM, profile = Profile.LOW_MEMORY_JS))
        assertEquals("collektive-cbor-low-memory-js", output.wireFormat)
    }

    @Test
    fun failsOnMissingTopologies() {
        assertFailsWith<Exception> { run(Mode.VERIFY, path = "$SPEC_DIRECTORY/missing.json") }
    }
}
