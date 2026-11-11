package aggbench.scafi2.programs

import aggbench.scafi2.workload.Benchmark

object Programs {
  def of(benchmark: Benchmark): BenchmarkProgram = benchmark match {
    case Benchmark.Noop         => new Noop
    case Benchmark.StateCounter => new StateCounter
    case Benchmark.NbrMin       => new NbrMin
    case Benchmark.Gradient     => new Gradient
    case Benchmark.Channel      => new Channel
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

final class Channel extends BenchmarkProgram {
  private val Width = 0.5

  override def main(): Double = {
    val toSource = align("g_src")(_ => distanceTo(isSource))
    val toTarget = align("g_dst")(_ => distanceTo(isTarget))
    val sourceDistanceAtTarget = mux(isTarget)(toSource)(Unreachable)
    val between = align("g_bet")(_ => gossipMin(sourceDistanceAtTarget))
    val onPath = toSource + toTarget <= between + Width
    if (between.isFinite && onPath) 1.0 else 0.0
  }

  private def gossipMin(local: Double): Double =
    share(Unreachable)((_, nbrValue) => math.min(local, foldhood(Unreachable)(math.min)(nbrValue())))
}
