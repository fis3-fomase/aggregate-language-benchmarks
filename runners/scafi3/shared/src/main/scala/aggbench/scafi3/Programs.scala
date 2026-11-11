package aggbench.scafi3

import it.unibo.scafi.libraries.All.{*, given}
import it.unibo.scafi.message.Codable

/** An aggregate program: one device round returning the device result. */
type Program = DeviceContext ?=> Double

/** The benchmark workloads, written with the ScaFi 3 standard libraries. */
final class Programs(params: Params, wire: Wire):
  import Programs.*

  private given Codable[Double, wire.Scalar] = wire.scalar
  private given Codable[IArray[Double], wire.Vector] = wire.vector

  def of(benchmark: Benchmark): Program = benchmark match
    case Benchmark.Noop         => 0.0
    case Benchmark.StateCounter => evolve(0)(_ + 1).toDouble
    case Benchmark.NbrMin       => nbrMin(localId)
    case Benchmark.Gradient     => distanceTo(sensors.isSource)
    case Benchmark.Channel      => channel
    case Benchmark.CallDepth    => nested(params.depth, localId)
    case Benchmark.CommWidth    => (0 until params.width).map(index => widthExchange(index)).sum
    case Benchmark.DomainBranch =>
      tree(params.branchLevels, localId % params.branches, localId)
    case Benchmark.VectorPayload => vectorPayload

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

  private def nested(depth: Int, value: Double)(using DeviceContext): Double =
    if depth <= 1 then nbrMin(value) + 1
    else align(NestingToken)(() => nested(depth - 1, value)) + 1

  private def widthExchange(index: Int)(using DeviceContext): Double =
    align(index.toString)(() => nbrMin(localId * WidthStride + index))

  /** Both arms are the same on purpose: only the branch alignment separates the domains. */
  private def tree(level: Int, partition: Int, value: Double)(using DeviceContext): Double =
    if level == 0 then nbrMin(value)
    else
      val upperHalf = (partition >> (level - 1) & 1) == 1
      branch(upperHalf)(tree(level - 1, partition, value))(tree(level - 1, partition, value))

  private def vectorPayload(using DeviceContext): Double =
    val payload = sensors.payload
    val zero = IArray.fill(payload.length)(0.0)
    val total = neighborValues[wire.Vector, IArray[Double]](payload).fold(zero)(componentWiseSum)
    total.head + total.last

object Programs:
  /** Alignment token of every nesting level of `call_depth`. */
  private val NestingToken = "d"

  /** Exchange `k` of node `i` in `comm_width` shares `i * WidthStride + k`. */
  private val WidthStride = 100

  /** Slack added to the source-target distance when deciding channel membership. */
  private val ChannelWidth = 0.5

  private def sensors(using context: DeviceContext): Sensors = context.sensors

  private def componentWiseSum(left: IArray[Double], right: IArray[Double]): IArray[Double] =
    IArray.tabulate(left.length)(index => left(index) + right(index))
