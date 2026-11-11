package aggbench.scafi3

import it.unibo.scafi.libraries.All.{*, given}
import it.unibo.scafi.message.Codable

/** An aggregate program: one device round returning the device result. */
type Program = DeviceContext ?=> Double

/** The benchmark workloads, written with the ScaFi 3 standard libraries. */
final class Programs(wire: Wire):
  import Programs.*

  private given Codable[Double, wire.Scalar] = wire.scalar

  def of(benchmark: Benchmark): Program = benchmark match
    case Benchmark.Noop         => 0.0
    case Benchmark.StateCounter => evolve(0)(_ + 1).toDouble
    case Benchmark.NbrMin       => nbrMin(localId)
    case Benchmark.Gradient     => distanceTo(sensors.isSource)
    case Benchmark.Channel      => channel
    case unsupported            => throw UnsupportedOperationException(unsupported.id)

  private def nbrMin(value: Double)(using DeviceContext): Double =
    neighborValues[wire.Scalar, Double](value).min

  private def distanceTo(source: Boolean)(using DeviceContext): Double =
    sensorDistanceTo[wire.Scalar, Double](source)

  private def channel(using DeviceContext): Double =
    val toSource = align("g_src")(() => distanceTo(sensors.isSource))
    val toTarget = align("g_dst")(() => distanceTo(sensors.isTarget))
    val gossiped = if sensors.isTarget then toSource else Double.PositiveInfinity
    val width = align("g_bet")(() => gossipMin(gossiped))
    if width.isFinite && toSource + toTarget <= width + ChannelWidth then 1.0 else 0.0

  private def gossipMin(local: Double)(using DeviceContext): Double =
    share[wire.Scalar, Double](Double.PositiveInfinity)(shared => local.min(shared.min))

object Programs:
  /** Slack added to the source-target distance when deciding channel membership. */
  private val ChannelWidth = 0.5

  private def sensors(using context: DeviceContext): Sensors = context.sensors
