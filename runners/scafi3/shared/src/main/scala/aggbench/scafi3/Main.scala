package aggbench.scafi3

object Main:
  def main(args: Array[String]): Unit =
    val exitCode =
      Runner.run(PlatformProcess.arguments(args), PlatformProbes, println, Console.err.println)
    if exitCode != Runner.Succeeded then PlatformProcess.exit(exitCode)
