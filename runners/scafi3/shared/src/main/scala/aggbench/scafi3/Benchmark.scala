package aggbench.scafi3

/** The workloads of the suite, identified by their contract names. */
enum Benchmark(val id: String):
  case Noop extends Benchmark("noop")
  case StateCounter extends Benchmark("state_counter")
  case NbrMin extends Benchmark("nbr_min")
  case Gradient extends Benchmark("gradient")
  case Channel extends Benchmark("channel")
  case CallDepth extends Benchmark("call_depth")
  case CommWidth extends Benchmark("comm_width")
  case DomainBranch extends Benchmark("domain_branch")
  case VectorPayload extends Benchmark("vector_payload")

object Benchmark:
  def withId(id: String): Option[Benchmark] = values.find(_.id == id)
