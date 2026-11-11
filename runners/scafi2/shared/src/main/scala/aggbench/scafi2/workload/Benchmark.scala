package aggbench.scafi2.workload

sealed abstract class Benchmark(val name: String)

object Benchmark {
  case object Noop extends Benchmark("noop")

  val values: Seq[Benchmark] = Seq(Noop)

  def fromName(name: String): Option[Benchmark] = values.find(_.name == name)
}
