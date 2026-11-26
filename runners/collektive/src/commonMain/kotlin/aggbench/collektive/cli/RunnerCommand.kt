package aggbench.collektive.cli

import aggbench.collektive.alignment.Profile
import aggbench.collektive.modes.Mode
import aggbench.collektive.modes.RoundPlan
import aggbench.collektive.output.RunnerOutput
import aggbench.collektive.output.toJson
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Params
import aggbench.collektive.workload.Workload
import com.github.ajalt.clikt.core.CliktCommand
import com.github.ajalt.clikt.core.CliktError
import com.github.ajalt.clikt.core.ProgramResult
import com.github.ajalt.clikt.core.UsageError
import com.github.ajalt.clikt.core.parse
import com.github.ajalt.clikt.parameters.options.convert
import com.github.ajalt.clikt.parameters.options.default
import com.github.ajalt.clikt.parameters.options.option
import com.github.ajalt.clikt.parameters.options.required
import com.github.ajalt.clikt.parameters.options.validate
import com.github.ajalt.clikt.parameters.types.choice
import com.github.ajalt.clikt.parameters.types.int
import com.github.ajalt.clikt.parameters.types.restrictTo

private const val USAGE_ERROR_STATUS = 2

/** Command line of the runner: parses an [Invocation], hands it to [execute] and prints the output. */
class RunnerCommand(
    private val execute: (Invocation) -> RunnerOutput,
) : CliktCommand(name = "collektive-bench") {
    private val topologyPath by option("--topology", help = "Topology file").required()
    private val benchmark by option("--benchmark", help = "Workload to run")
        .choice(Benchmark.entries.associateBy(Benchmark::id))
        .required()
    private val params by option("--params", help = "JSON object of workload parameters")
        .convert("JSON") { text -> Params.parse(text) }
        .default(Params())
    private val warmupRounds by option("--warmup-rounds", help = "Rounds run before measuring")
        .int()
        .restrictTo(min = 0)
        .required()
    private val measureRounds by option("--measure-rounds", help = "Rounds per measured sample")
        .int()
        .restrictTo(min = 1)
        .required()
    private val repetitions by option("--repetitions", help = "Number of timing samples")
        .int()
        .restrictTo(min = 1)
        .required()
    private val mode by option("--mode", help = "Measurement protocol")
        .choice(Mode.entries.associateBy(Mode::id))
        .required()
    private val profile by option("--profile", help = "Performance profile")
        .choice(Profile.entries.associateBy(Profile::id))
        .default(Profile.DEFAULT)
        .validate { profile ->
            require(mode != Mode.COMM || profile.serializable) { "the ${profile.id} profile cannot serialize messages for --mode comm" }
        }

    override fun run() {
        val invocation =
            Invocation(
                topologyPath = topologyPath,
                workload = Workload(benchmark, params),
                plan = RoundPlan(warmupRounds, measureRounds, repetitions),
                mode = mode,
                profile = profile,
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

/** Parses [argv] and runs the command, turning usage errors into exit status 2. */
fun RunnerCommand.parseWithExitStatus(argv: List<String>) {
    try {
        parse(argv)
    } catch (error: UsageError) {
        echoFormattedHelp(error)
        throw ProgramResult(USAGE_ERROR_STATUS)
    }
}
