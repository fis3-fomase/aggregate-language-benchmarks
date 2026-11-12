package aggbench.protelis.cli

import aggbench.protelis.modes.Mode
import aggbench.protelis.modes.RoundPlan
import aggbench.protelis.output.RunnerOutput
import aggbench.protelis.output.toJson
import aggbench.protelis.workload.Benchmark
import aggbench.protelis.workload.Params
import aggbench.protelis.workload.Workload
import com.github.ajalt.clikt.core.CliktCommand
import com.github.ajalt.clikt.core.CliktError
import com.github.ajalt.clikt.core.MissingOption
import com.github.ajalt.clikt.core.ProgramResult
import com.github.ajalt.clikt.core.UsageError
import com.github.ajalt.clikt.core.parse
import com.github.ajalt.clikt.parameters.options.NullableOption
import com.github.ajalt.clikt.parameters.options.OptionWithValues
import com.github.ajalt.clikt.parameters.options.convert
import com.github.ajalt.clikt.parameters.options.option
import com.github.ajalt.clikt.parameters.options.transformAll
import com.github.ajalt.clikt.parameters.types.choice
import com.github.ajalt.clikt.parameters.types.int
import com.github.ajalt.clikt.parameters.types.restrictTo

private const val USAGE_ERROR_STATUS = 2

/** Command line of the runner: parses an [Invocation], hands it to [execute] and prints the output. */
class RunnerCommand(
    private val execute: (Invocation) -> RunnerOutput,
) : CliktCommand(name = "protelis-bench") {
    private val topologyPath by option("--topology", help = "Topology file").requiredOnce()
    private val benchmark by option("--benchmark", help = "Workload to run")
        .choice(Benchmark.entries.associateBy(Benchmark::id))
        .requiredOnce()
    private val params by option("--params", help = "JSON object of workload parameters")
        .convert("JSON") { text -> Params.parse(text) }
        .optionalOnce(Params())
    private val warmupRounds by option("--warmup-rounds", help = "Rounds run before measuring")
        .int()
        .restrictTo(min = 0)
        .requiredOnce()
    private val measureRounds by option("--measure-rounds", help = "Rounds per measured sample")
        .int()
        .restrictTo(min = 1)
        .requiredOnce()
    private val repetitions by option("--repetitions", help = "Number of timing samples")
        .int()
        .restrictTo(min = 1)
        .requiredOnce()
    private val mode by option("--mode", help = "Measurement protocol")
        .choice(Mode.entries.associateBy(Mode::id))
        .requiredOnce()

    override fun run() {
        val invocation =
            Invocation(
                topologyPath = topologyPath,
                workload = Workload(benchmark, params),
                plan = RoundPlan(warmupRounds, measureRounds, repetitions),
                mode = mode,
            )
        val output =
            try {
                execute(invocation)
            } catch (failure: Exception) {
                throw CliktError("${failure::class.simpleName}: ${failure.message}", failure)
            }
        echo(output.toJson())
    }
}

private fun <T : Any, ValueT> NullableOption<T, ValueT>.requiredOnce(): OptionWithValues<T, T, ValueT> =
    transformAll(showAsRequired = true) { values ->
        when (values.size) {
            0 -> throw MissingOption(option)
            1 -> values.single()
            else -> fail("option cannot be repeated")
        }
    }

private fun <T : Any, ValueT> NullableOption<T, ValueT>.optionalOnce(default: T): OptionWithValues<T, T, ValueT> =
    transformAll { values ->
        when (values.size) {
            0 -> default
            1 -> values.single()
            else -> fail("option cannot be repeated")
        }
    }

/** Parses [argv] and runs the command, turning usage errors into exit status 2. */
fun RunnerCommand.parseWithExitStatus(argv: List<String>) {
    try {
        parse(argv)
    } catch (error: UsageError) {
        echoFormattedHelp(error)
        throw ProgramResult(USAGE_ERROR_STATUS)
    }
}
