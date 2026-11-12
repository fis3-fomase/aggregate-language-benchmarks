package aggbench.protelis.cli

import aggbench.protelis.modes.Mode
import aggbench.protelis.modes.RoundPlan
import aggbench.protelis.output.RunnerOutput
import aggbench.protelis.output.VerifyOutput
import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import aggbench.protelis.workload.Workload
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
        )

    private var received: Invocation? = null

    private fun run(
        arguments: List<String> = validArguments.flatMap { (flag, value) -> listOf(flag, value) },
        execute: (Invocation) -> RunnerOutput = { VerifyOutput(listOf(1.5, null)) },
    ): CliktCommandTestResult {
        val command =
            RunnerCommand { invocation ->
                received = invocation
                execute(invocation)
            }
        return command.test(arguments) { command.parseWithExitStatus(it) }
    }

    private fun runMap(arguments: Map<String, String>): CliktCommandTestResult =
        run(arguments.flatMap { (flag, value) -> listOf(flag, value) })

    @Test
    fun parsesEveryFlag() {
        run()
        val expected =
            Invocation(
                topologyPath = "topology.json",
                workload = Workload(Benchmark.CALL_DEPTH, Params(depth = 3)),
                plan = RoundPlan(warmupRounds = 2, measureRounds = 5, repetitions = 4),
                mode = Mode.TIMING,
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
        runMap(validArguments - "--params")
        assertEquals(Params(), received?.workload?.params)
    }

    @Test
    fun clampsParamsBelowOne() {
        runMap(validArguments + ("--params" to """{"depth": 0, "width": -3}"""))
        assertEquals(Params(depth = 1, width = 1), received?.workload?.params)
    }

    @Test
    fun rejectsUnknownFlags() = assertUsageError(validArguments + ("--target-id" to "x"))

    @Test
    fun rejectsRepeatedFlags() {
        val duplicated = validArguments.flatMap { (flag, value) -> listOf(flag, value) } + listOf("--mode", "verify")
        val result = run(duplicated)
        assertEquals(USAGE_ERROR, result.statusCode, result.stderr)
        assertEquals("", result.stdout)
        assertNull(received)
    }

    @Test
    fun rejectsMissingFlags() = assertUsageError(validArguments - "--mode")

    @Test
    fun rejectsUnknownBenchmarks() = assertUsageError(validArguments + ("--benchmark" to "flocking"))

    @Test
    fun rejectsUnknownModes() = assertUsageError(validArguments + ("--mode" to "profile"))

    @Test
    fun rejectsMalformedParams() = assertUsageError(validArguments + ("--params" to "{depth: 3"))

    @Test
    fun rejectsNonIntegerParams() = assertUsageError(validArguments + ("--params" to """{"depth": 1.5}"""))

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
        val result = runMap(arguments)
        assertEquals(USAGE_ERROR, result.statusCode, result.stderr)
        assertEquals("", result.stdout)
        assertTrue(result.stderr.isNotBlank())
        assertNull(received)
    }
}
