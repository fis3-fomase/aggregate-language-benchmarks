package aggbench.collektive.modes

import aggbench.collektive.alignment.DepthRecordingProfile
import aggbench.collektive.alignment.Profile
import aggbench.collektive.network.CborMessaging
import aggbench.collektive.network.Network
import aggbench.collektive.output.CommOutput
import aggbench.collektive.output.NodeTraffic
import aggbench.collektive.workload.Scenario

/**
 * Runs [warmupRounds] rounds over the production wire format, with the paths of the scenario's profile,
 * and describes the messages of the last one.
 *
 * @throws IllegalArgumentException if the profile cannot serialize its paths.
 */
fun Scenario.comm(warmupRounds: Int): CommOutput {
    require(profile.serializable) { "the ${profile.id} profile cannot serialize its messages" }
    val alignment = DepthRecordingProfile(profile.performanceProfile)
    val wire = CborMessaging()
    val network = network(wire, alignment)
    repeat(warmupRounds) { network.step() }
    return CommOutput(profile.wireFormat, network.traffic(wire, alignment))
}

/** Paths are part of the bytes on the wire, so every profile has its own wire format. */
private val Profile.wireFormat: String get() = "collektive-cbor-$id"

/**
 * Messages produced by every device in the last step of this network, serialized by [wire],
 * with the depth of their paths as recorded by the [alignment] the network runs with.
 */
fun Network<ByteArray>.traffic(
    wire: CborMessaging,
    alignment: DepthRecordingProfile,
): List<NodeTraffic> = topology.devices.map { device -> trafficOf(device, wire, alignment) }

private fun Network<ByteArray>.trafficOf(
    device: Int,
    wire: CborMessaging,
    alignment: DepthRecordingProfile,
): NodeTraffic {
    val receivers = topology.neighbors[device]
    val envelope = outboxOf(device) ?: return NodeTraffic(0, 0, receivers.map { 0 }, broadcastable = true)
    val messages = receivers.map { receiver -> wire.message(envelope, receiver) }
    val sample = messages.firstOrNull() ?: wire.message(envelope, device)
    val encoded = messages.map(wire::encode)
    return NodeTraffic(
        entries = sample.sharedData.size,
        maxDepth = sample.sharedData.keys.maxOfOrNull(alignment::depthOf) ?: 0,
        bytesTo = encoded.map { it.size },
        broadcastable = encoded.all { it.contentEquals(encoded.first()) },
    )
}
