package aggbench.scafi3

import it.unibo.scafi.libraries.All.{*, given}
import it.unibo.scafi.message.Codable

/** An aggregate program: one device round returning the device result. */
type Program = DeviceContext ?=> Double

/** The benchmark workloads, written with the ScaFi 3 standard libraries. */
final class Programs(wire: Wire):
  private given Codable[Double, wire.Scalar] = wire.scalar

  def of(benchmark: Benchmark): Program = benchmark match
    case Benchmark.Noop         => 0.0
    case Benchmark.StateCounter => evolve(0)(_ + 1).toDouble
    case Benchmark.NbrMin       => nbrMin(localId)
    case unsupported            => throw UnsupportedOperationException(unsupported.id)

  private def nbrMin(value: Double)(using DeviceContext): Double =
    neighborValues[wire.Scalar, Double](value).min
