package aggbench.scafi3

/** Per-node sensor readings, computed once when the network is built. */
final case class Sensors(
    isSource: Boolean,
    isTarget: Boolean,
    distances: Map[Int, Double],
    payload: IArray[Double],
)

object Sensors:
  private val SelfDistance = 0.0
  private val PayloadStep = 0.001

  def of(topology: Topology, params: Params)(node: Int): Sensors = Sensors(
    isSource = topology.sources.contains(node),
    isTarget = topology.targets.contains(node),
    distances = topology.neighbors(node).zip(topology.weights(node)).toMap + (node -> SelfDistance),
    payload = IArray.tabulate(params.payloadLen)(index => (node + 1) + index * PayloadStep),
  )
