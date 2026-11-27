package aggbench.collektive.cli

import aggbench.collektive.alignment.Profile
import aggbench.collektive.modes.Mode
import aggbench.collektive.modes.RoundPlan
import aggbench.collektive.output.RunnerOutput
import aggbench.collektive.output.VerifyOutput
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Params
import aggbench.collektive.workload.Workload
import com.github.ajalt.clikt.testing.CliktCommandTestResult
import com.github.ajalt.clikt.testing.test
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

private const val USAGE_ERROR = 2
private const val FAILURE = 1

class RunnerCommandTest {
    private val validArguments =
        mapOf(
            "--topology" to "topology.json",
            "--benchmark" to "call_depth",
            "--params" to """{"depth": 3}""",
            "--warmup-rounds" to "2",
            "--measure-rounds" to "5",
            "--repetitions" to "4",
            "--mode" to "timing",
            "--profile" to "low-memory-fast",
        )

    private var received: Invocation? = null

    private fun run(
        arguments: Map<String, String> = validArguments,
        execute: (Invocation) -> RunnerOutput = { VerifyOutput(listOf(1.5, null)) },
    ): CliktCommandTestResult {
        val command =
            RunnerCommand { invocation ->
                received = invocation
                execute(invocation)
            }
        return command.test(arguments.flatMap { (flag, value) -> listOf(flag, value) }) { command.parseWithExitStatus(it) }
    }

    @Test
    fun parsesEveryFlag() {
        run()
        val expected =
            Invocation(
                topologyPath = "topology.json",
                workload = Workload(Benchmark.CALL_DEPTH, Params(depth = 3)),
                plan = RoundPlan(warmupRounds = 2, measureRounds = 5, repetitions = 4),
                mode = Mode.TIMING,
                profile = Profile.LOW_MEMORY_FAST,
            )
        assertEquals(expected, received)
    }

    @Test
    fun printsTheOutputAsOneJsonLine() {
        val result = run()
        assertEquals(0, result.statusCode)
        assertEquals("{\"mode\":\"verify\",\"results\":[1.5,null]}\n", result.stdout)
    }

    @Test
    fun defaultsToEmptyParams() {
        run(validArguments - "--params")
        assertEquals(Params(), received?.workload?.params)
    }

    @Test
    fun clampsParamsBelowOne() {
        run(validArguments + ("--params" to """{"depth": 0, "width": -3}"""))
        assertEquals(Params(depth = 1, width = 1), received?.workload?.params)
    }

    @Test
    fun defaultsToTheCryptographicDeploymentProfile() {
        run(validArguments - "--profile")
        assertEquals(Profile.DEPLOYMENT_CRYPTO, received?.profile)
    }

    @Test
    fun parsesEveryProfile() {
        val parsed =
            Profile.entries.map { profile ->
                run(validArguments + ("--profile" to profile.id))
                received?.profile
            }
        assertEquals(Profile.entries, parsed)
    }

    @Test
    fun measuresCommunicationWithSerializableProfiles() {
        run(validArguments + ("--mode" to "comm") + ("--profile" to "low-memory-js"))
        assertEquals(Mode.COMM, received?.mode)
    }

    @Test
    fun rejectsUnknownProfiles() = assertUsageError(validArguments + ("--profile" to "turbo"))

    @Test
    fun rejectsCommunicationWithTheSimulationProfile() =
        assertUsageError(validArguments + ("--mode" to "comm") + ("--profile" to "simulation"))

    @Test
    fun measuresCommunicationWithTheDefaultProfile() {
        run(validArguments + ("--mode" to "comm") - "--profile")
        assertEquals(Mode.COMM, received?.mode)
        assertEquals(Profile.DEPLOYMENT_CRYPTO, received?.profile)
    }

    @Test
    fun rejectsUnknownFlags() = assertUsageError(validArguments + ("--target-id" to "x"))

    @Test
    fun rejectsMissingFlags() = assertUsageError(validArguments - "--mode")

    @Test
    fun rejectsUnknownBenchmarks() = assertUsageError(validArguments + ("--benchmark" to "flocking"))

    @Test
    fun rejectsUnknownModes() = assertUsageError(validArguments + ("--mode" to "profile"))

    @Test
    fun rejectsMalformedParams() = assertUsageError(validArguments + ("--params" to "{depth: 3"))

    @Test
    fun rejectsUnknownParams() = assertUsageError(validArguments + ("--params" to """{"height": 3}"""))

    @Test
    fun rejectsNegativeWarmup() = assertUsageError(validArguments + ("--warmup-rounds" to "-1"))

    @Test
    fun rejectsZeroMeasureRounds() = assertUsageError(validArguments + ("--measure-rounds" to "0"))

    @Test
    fun rejectsZeroRepetitions() = assertUsageError(validArguments + ("--repetitions" to "0"))

    @Test
    fun reportsFailuresWithStatusOne() {
        val result = run { error("topology not found") }
        assertEquals(FAILURE, result.statusCode)
        assertEquals("", result.stdout)
        assertTrue("topology not found" in result.stderr)
    }

    private fun assertUsageError(arguments: Map<String, String>) {
        val result = run(arguments)
        assertEquals(USAGE_ERROR, result.statusCode, result.stderr)
        assertEquals("", result.stdout)
        assertTrue(result.stderr.isNotBlank())
        assertNull(received)
    }
}
