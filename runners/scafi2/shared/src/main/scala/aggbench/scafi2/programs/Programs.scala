package aggbench.scafi2.programs

import aggbench.scafi2.workload.Benchmark

object Programs {
  def of(benchmark: Benchmark): BenchmarkProgram = benchmark match {
    case Benchmark.Noop => new Noop
  }
}

final class Noop extends BenchmarkProgram {
  override def main(): Double = 0.0
}
