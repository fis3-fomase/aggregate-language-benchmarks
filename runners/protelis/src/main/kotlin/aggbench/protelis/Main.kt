package aggbench.protelis

import aggbench.protelis.cli.RunnerCommand
import aggbench.protelis.cli.execute
import aggbench.protelis.cli.parseWithExitStatus
import com.github.ajalt.clikt.parsers.CommandLineParser

fun main(args: Array<String>) {
    val command = RunnerCommand { invocation -> execute(invocation) }
    CommandLineParser.main(command) { command.parseWithExitStatus(args.asList()) }
}
