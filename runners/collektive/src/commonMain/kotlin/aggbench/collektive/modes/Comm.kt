package aggbench.collektive.modes

import aggbench.collektive.network.CborMessaging
import aggbench.collektive.network.Network
import aggbench.collektive.output.CommOutput
import aggbench.collektive.output.NodeTraffic
import aggbench.collektive.workload.Scenario

private const val WIRE_FORMAT = "collektive-cbor-digest"

/** Runs [warmupRounds] rounds over the production wire format and describes the messages of the last one. */
fun Scenario.comm(warmupRounds: Int): CommOutput {
    val wire = CborMessaging()
    val network = network(wire)
    repeat(warmupRounds) { network.step() }
    return network.traffic(wire)
}

/** Messages produced by every device in the last step of this network, serialized by [wire]. */
fun Network<ByteArray>.traffic(wire: CborMessaging): CommOutput =
    CommOutput(WIRE_FORMAT, topology.devices.map { device -> trafficOf(device, wire) })

private fun Network<ByteArray>.trafficOf(
    device: Int,
    wire: CborMessaging,
): NodeTraffic {
    val receivers = topology.neighbors[device]
    val envelope = outboxOf(device) ?: return NodeTraffic(0, 0, receivers.map { 0 }, broadcastable = true)
    val messages = receivers.map { receiver -> wire.message(envelope, receiver) }
    val sample = messages.firstOrNull() ?: wire.message(envelope, device)
    val encoded = messages.map(wire::encode)
    return NodeTraffic(
        entries = sample.sharedData.size,
        maxDepth = sample.sharedData.keys.maxOfOrNull(wire.pathFactory::tokenCountOf) ?: 0,
        bytesTo = encoded.map { it.size },
        broadcastable = encoded.all { it.contentEquals(encoded.first()) },
    )
}
