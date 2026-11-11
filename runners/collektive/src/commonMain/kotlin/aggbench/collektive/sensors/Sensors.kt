package aggbench.collektive.sensors

import aggbench.collektive.topology.Topology

private const val PAYLOAD_STEP = 0.001

/** Local sensor readings of one device, computed once when the network is built. */
class Sensors(
    val isSource: Boolean,
    val isTarget: Boolean,
    private val weights: Map<Int, Double>,
    val payload: DoubleArray,
) {
    /** Weight of the edge towards the [neighbor] device. */
    fun weightTo(neighbor: Int): Double = weights.getValue(neighbor)
}

/** Sensor readings of every device of the topology, with payload vectors of [payloadLength] components. */
fun Topology.sensors(payloadLength: Int): List<Sensors> =
    devices.map { device ->
        Sensors(
            isSource = device in sources,
            isTarget = device in targets,
            weights = neighbors[device].zip(weights[device]).toMap(),
            payload = DoubleArray(payloadLength) { component -> (device + 1) + component * PAYLOAD_STEP },
        )
    }
