package aggbench.protelis.sensors

import aggbench.protelis.topology.Topology
import org.protelis.lang.datatype.DatatypeFactory
import org.protelis.lang.datatype.Tuple
import org.protelis.lang.datatype.impl.IntegerUID

private const val PAYLOAD_STEP = 0.001

/** Local sensor readings of one device, computed once when the network is built. */
class Sensors(
    val deviceId: Int,
    val uid: IntegerUID,
    val isSource: Boolean,
    val isTarget: Boolean,
    private val weights: Map<Int, Double>,
    val payload: Tuple,
) {
    /** Weight of the edge towards [otherId], or `0.0` for the device itself. */
    fun weightOrSelf(otherId: Int): Double = weights.getValue(otherId)
}

/** Sensor readings of every device of the topology, with payload tuples of [payloadLength] components. */
fun Topology.sensors(payloadLength: Int): List<Sensors> =
    devices.map { device ->
        val edgeWeights =
            buildMap(neighbors[device].size + 1) {
                put(device, 0.0)
                neighbors[device].zip(weights[device]).forEach { (neighbor, weight) -> put(neighbor, weight) }
            }
        val components = Array<Any>(payloadLength) { component -> (device + 1) + component * PAYLOAD_STEP }
        Sensors(
            deviceId = device,
            uid = IntegerUID(device),
            isSource = device in sources,
            isTarget = device in targets,
            weights = edgeWeights,
            payload = DatatypeFactory.createTuple(*components),
        )
    }
