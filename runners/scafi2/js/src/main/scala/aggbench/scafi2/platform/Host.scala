package aggbench.scafi2.platform

object Host {
  private val ScriptArgumentsOffset = 2

  /** Scala.js hands no arguments to `main`: they come from `process.argv`. */
  def arguments(mainArguments: Array[String]): Seq[String] =
    mainArguments.toSeq ++ NodeProcess.argv.toSeq.drop(ScriptArgumentsOffset)

  def exit(status: Int): Unit = NodeProcess.exitCode = status
}
