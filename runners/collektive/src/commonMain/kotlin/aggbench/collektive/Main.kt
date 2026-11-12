package aggbench.collektive

import aggbench.collektive.cli.RunnerCommand
import aggbench.collektive.cli.execute
import aggbench.collektive.cli.parseWithExitStatus
import com.github.ajalt.clikt.parsers.CommandLineParser

fun main(args: Array<String>) {
    val command = RunnerCommand { invocation -> execute(invocation) }
    CommandLineParser.main(command) { command.parseWithExitStatus(args.asList()) }
}
