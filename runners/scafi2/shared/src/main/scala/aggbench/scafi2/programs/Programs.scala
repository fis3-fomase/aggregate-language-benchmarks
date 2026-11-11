package aggbench.scafi2.programs

import aggbench.scafi2.workload.Benchmark

object Programs {
  def of(benchmark: Benchmark): BenchmarkProgram = benchmark match {
    case Benchmark.Noop         => new Noop
    case Benchmark.StateCounter => new StateCounter
    case Benchmark.NbrMin       => new NbrMin
    case Benchmark.Gradient     => new Gradient
  }
}

final class Noop extends BenchmarkProgram {
  override def main(): Double = 0.0
}

final class StateCounter extends BenchmarkProgram {
  override def main(): Double = rep(0)(_ + 1).toDouble
}

final class NbrMin extends BenchmarkProgram {
  override def main(): Double = nbrMin(mid().toDouble)
}

final class Gradient extends BenchmarkProgram {
  override def main(): Double = distanceTo(isSource)
}
