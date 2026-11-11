package aggbench.scafi2.workload

sealed abstract class Benchmark(val name: String)

object Benchmark {
  case object Noop extends Benchmark("noop")
  case object StateCounter extends Benchmark("state_counter")

  val values: Seq[Benchmark] = Seq(Noop, StateCounter)

  def fromName(name: String): Option[Benchmark] = values.find(_.name == name)
}
