package aggbench.protelis.modes

import aggbench.protelis.network.JavaStreamMessaging
import aggbench.protelis.network.Network
import aggbench.protelis.output.CommOutput
import aggbench.protelis.output.NodeTraffic
import aggbench.protelis.workload.Scenario

private const val WIRE_FORMAT = "protelis-java-serialization"

/** Runs [warmupRounds] rounds over Protelis's wire format and describes the messages of the last one. */
fun Scenario.comm(warmupRounds: Int): CommOutput {
    val wire = JavaStreamMessaging()
    val network = network(wire)
    repeat(warmupRounds) { network.step() }
    return network.traffic(wire)
}

/** Messages produced by every device in the last step of this network, serialized by [wire]. */
fun Network<ByteArray>.traffic(wire: JavaStreamMessaging): CommOutput =
    CommOutput(WIRE_FORMAT, topology.devices.map { device -> trafficOf(device, wire) })

private fun Network<ByteArray>.trafficOf(
    device: Int,
    wire: JavaStreamMessaging,
): NodeTraffic {
    val receivers = topology.neighbors[device]
    val record = outboxOf(device) ?: return NodeTraffic(0, 0, receivers.map { 0 }, broadcastable = true)
    return NodeTraffic(
        entries = record.export.size,
        maxDepth = record.export.keys.maxOfOrNull(wire.pathFactory::depthOf) ?: 0,
        bytesTo = List(receivers.size) { record.payload.size },
        broadcastable = true,
    )
}
