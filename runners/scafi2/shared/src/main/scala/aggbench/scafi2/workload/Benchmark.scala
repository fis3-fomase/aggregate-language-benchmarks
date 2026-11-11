package aggbench.scafi2.workload

sealed abstract class Benchmark(val name: String)

object Benchmark {
  case object Noop extends Benchmark("noop")
  case object StateCounter extends Benchmark("state_counter")
  case object NbrMin extends Benchmark("nbr_min")
  case object Gradient extends Benchmark("gradient")
  case object Channel extends Benchmark("channel")

  val values: Seq[Benchmark] = Seq(Noop, StateCounter, NbrMin, Gradient, Channel)

  def fromName(name: String): Option[Benchmark] = values.find(_.name == name)
}
