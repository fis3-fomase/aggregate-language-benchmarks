package aggbench.scafi2.platform

object Host {
  def arguments(mainArguments: Array[String]): Seq[String] = mainArguments.toSeq

  def exit(status: Int): Unit = sys.exit(status)
}
