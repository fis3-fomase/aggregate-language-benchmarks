package aggbench.scafi3

object PlatformProcess:
  def arguments(mainArguments: Array[String]): Seq[String] = mainArguments.toSeq

  def exit(code: Int): Unit = sys.exit(code)
