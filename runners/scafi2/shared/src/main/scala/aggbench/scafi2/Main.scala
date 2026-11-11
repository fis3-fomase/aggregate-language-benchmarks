package aggbench.scafi2

import aggbench.scafi2.output.JsonOutput
import aggbench.scafi2.platform.{Host, PlatformProbes}

object Main {
  private val Success = 0

  def main(args: Array[String]): Unit = {
    val exitCode = Runner.run(Host.arguments(args), PlatformProbes) match {
      case Right(report) =>
        println(JsonOutput.render(report))
        Success
      case Left(failure) =>
        System.err.println(s"scafi2: ${failure.message}")
        failure.exitCode
    }
    Host.exit(exitCode)
  }
}
