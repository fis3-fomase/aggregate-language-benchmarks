package aggbench.scafi2.programs

import aggbench.scafi2.workload.{Benchmark, Params}

object Programs {
  def of(benchmark: Benchmark, params: Params): BenchmarkProgram = benchmark match {
    case Benchmark.Noop         => new Noop
    case Benchmark.StateCounter => new StateCounter
    case Benchmark.NbrMin       => new NbrMin
    case Benchmark.Gradient     => new Gradient
    case Benchmark.Channel      => new Channel
    case Benchmark.CallDepth    => new CallDepth(params.depth)
    case Benchmark.CommWidth    => new CommWidth(params.width)
    case Benchmark.DomainBranch => new DomainBranch(params.branches)
    case Benchmark.VectorPayload => new VectorPayload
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

final class CallDepth(depth: Int) extends BenchmarkProgram {
  override def main(): Double = nested(depth, mid().toDouble)

  private def nested(level: Int, value: Double): Double =
    if (level <= 1) nbrMin(value) + 1
    else align("d")(_ => nested(level - 1, value)) + 1
}

final class CommWidth(width: Int) extends BenchmarkProgram {
  private val Stride = 100

  override def main(): Double =
    (0 until width).map(key => align(key)(k => nbrMin((mid() * Stride + k).toDouble))).sum
}

final class DomainBranch(branches: Int) extends BenchmarkProgram {
  private val levels = Integer.SIZE - Integer.numberOfLeadingZeros(branches - 1)

  override def main(): Double = tree(levels, mid() % branches, mid().toDouble)

  /** Both arms are identical on purpose: only the branch alignment separates the domains. */
  private def tree(level: Int, partition: Int, value: Double): Double =
    if (level == 0) nbrMin(value)
    else
      branch(bit(partition, level - 1))(tree(level - 1, partition, value))(
        tree(level - 1, partition, value)
      )

  private def bit(number: Int, position: Int): Boolean = ((number >> position) & 1) == 1
}

final class VectorPayload extends BenchmarkProgram {
  override def main(): Double = {
    val payload = sense[Array[Double]](SensorNames.Payload)
    val zero = Array.fill(payload.length)(0.0)
    val total = foldhood(zero)(sum)(nbr(payload))
    total.head + total.last
  }

  private def sum(left: Array[Double], right: Array[Double]): Array[Double] =
    Array.tabulate(left.length)(component => left(component) + right(component))
}
