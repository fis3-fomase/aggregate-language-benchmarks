package aggbench.scafi2.workload

sealed abstract class Benchmark(val name: String)

object Benchmark {
  case object Noop extends Benchmark("noop")
  case object StateCounter extends Benchmark("state_counter")
  case object NbrMin extends Benchmark("nbr_min")
  case object Gradient extends Benchmark("gradient")
  case object Channel extends Benchmark("channel")
  case object CallDepth extends Benchmark("call_depth")
  case object CommWidth extends Benchmark("comm_width")
  case object DomainBranch extends Benchmark("domain_branch")
  case object VectorPayload extends Benchmark("vector_payload")

  val values: Seq[Benchmark] = Seq(
    Noop,
    StateCounter,
    NbrMin,
    Gradient,
    Channel,
    CallDepth,
    CommWidth,
    DomainBranch,
    VectorPayload
  )

  def fromName(name: String): Option[Benchmark] = values.find(_.name == name)
}
