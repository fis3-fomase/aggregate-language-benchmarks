package aggbench.protelis.network

import aggbench.protelis.programs.ProgramParams
import aggbench.protelis.sensors.Sensors
import aggbench.protelis.topology.Topology
import org.protelis.lang.datatype.DeviceUID
import org.protelis.vm.CodePath
import org.protelis.vm.NetworkManager
import org.protelis.vm.ProtelisProgram
import org.protelis.vm.ProtelisVM

/** Outbound message produced by a device in one round, in both structural and wire forms. */
class OutboundRecord<Payload : Any>(
    val export: ExportMap,
    val payload: Payload,
)

/**
 * Synchronous, double-buffered network: in each step every device runs one round, in ascending order,
 * seeing only the messages its neighbors produced in the previous step.
 */
class Network<Payload : Any>(
    val topology: Topology,
    private val program: ProtelisProgram,
    private val sensors: List<Sensors>,
    private val params: ProgramParams,
    private val messaging: Messaging<Payload>,
) {
    private var devices: List<DeviceSlot> = buildDevices()
    private var lastOutbox: List<OutboundRecord<Payload>>? = null
    private var lastResults: List<Double> = emptyList()

    /** Per-device results of the last step. */
    val results: List<Double> get() = lastResults

    /** Runs one round on every device and returns the sum of the finite results. */
    fun step(): Double {
        val currentOutbox = ArrayList<OutboundRecord<Payload>>(topology.nodes)
        val currentResults = ArrayList<Double>(topology.nodes)
        var checksum = 0.0
        for (device in topology.devices) {
            val slot = devices[device]
            slot.mailbox.deliver(inboxOf(device))
            slot.vm.runCycle()
            val export = slot.mailbox.takeSent()
            currentOutbox.add(OutboundRecord(export, messaging.encode(sensors[device].uid, export)))
            val result = (slot.vm.currentValue as Number).toDouble()
            currentResults.add(result)
            if (result.isFinite()) {
                checksum += result
            }
        }
        lastOutbox = currentOutbox
        lastResults = currentResults
        return checksum
    }

    /** Drops every state and message: the next step behaves like the first round of a fresh network. */
    fun reset() {
        devices = buildDevices()
        lastOutbox = null
        lastResults = emptyList()
    }

    /** Outbound record produced by [device] in the last step, if any step ran. */
    fun outboxOf(device: Int): OutboundRecord<Payload>? = lastOutbox?.getOrNull(device)

    private fun inboxOf(device: Int): Map<DeviceUID, ExportMap> {
        val previous = lastOutbox ?: return emptyMap()
        val neighbors = topology.neighbors[device]
        if (neighbors.isEmpty()) return emptyMap()
        return buildMap(neighbors.size) {
            for (neighbor in neighbors) {
                put(sensors[neighbor].uid, messaging.decode(previous[neighbor].payload))
            }
        }
    }

    private fun buildDevices(): List<DeviceSlot> =
        topology.devices.map { device ->
            val mailbox = DeviceMailbox()
            val context = DeviceContext(sensors[device], params, mailbox, messaging.codePathFactory)
            DeviceSlot(mailbox, ProtelisVM(program, context))
        }
}

private class DeviceSlot(
    val mailbox: DeviceMailbox,
    val vm: ProtelisVM,
)

private class DeviceMailbox : NetworkManager {
    private var incoming: Map<DeviceUID, ExportMap> = emptyMap()
    private var outgoing: ExportMap = emptyMap()

    fun deliver(messages: Map<DeviceUID, ExportMap>) {
        incoming = messages
    }

    fun takeSent(): ExportMap = outgoing.also { outgoing = emptyMap() }

    override fun getNeighborState(): Map<DeviceUID, Map<CodePath, Any>> = incoming.also { incoming = emptyMap() }

    override fun shareState(toSend: Map<CodePath, Any>) {
        outgoing = toSend
    }
}
