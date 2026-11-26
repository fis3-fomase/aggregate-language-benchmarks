package aggbench.collektive.network

import aggbench.collektive.programs.Program
import aggbench.collektive.sensors.Sensors
import aggbench.collektive.topology.Topology
import it.unibo.collektive.Collektive
import it.unibo.collektive.aggregate.AggregateResult
import it.unibo.collektive.aggregate.alignment.PerformanceProfile
import it.unibo.collektive.networking.OutboundEnvelope

/**
 * Synchronous, double-buffered network: in each step every device runs one round, in ascending order,
 * seeing only the messages its neighbors produced in the previous step.
 * Devices align with the stacks of the [performanceProfile] and exchange messages through [messaging].
 */
class Network<Payload>(
    val topology: Topology,
    private val program: Program,
    private val sensors: List<Sensors>,
    private val messaging: Messaging<Payload>,
    private val performanceProfile: PerformanceProfile,
) {
    private var lastRound: List<AggregateResult<Int, Double>> = emptyList()

    /** Per-device results of the last step. */
    val results: List<Double> get() = lastRound.map { it.result }

    /** Runs one round on every device and returns the sum of the finite results. */
    fun step(): Double {
        lastRound = topology.devices.map(::round)
        return results.filter(Double::isFinite).sum()
    }

    /** Drops every state and message: the next step behaves like the first round of a fresh network. */
    fun reset() {
        lastRound = emptyList()
    }

    /** Messages produced by [device] in the last step, if any step ran. */
    fun outboxOf(device: Int): OutboundEnvelope<Int>? = lastRound.getOrNull(device)?.toSend

    private fun round(device: Int): AggregateResult<Int, Double> =
        Collektive.aggregate(
            localId = device,
            performanceProfile = performanceProfile,
            previousState = lastRound.getOrNull(device)?.newState.orEmpty(),
            inbound = messaging.inbound(inboxOf(device)),
            inMemory = messaging.inMemory,
        ) {
            program(sensors[device])
        }

    private fun inboxOf(device: Int): Map<Int, SharedData<Payload>> =
        topology.neighbors[device]
            .mapNotNull { neighbor -> outboxOf(neighbor)?.let { neighbor to messaging.prepare(it, device) } }
            .toMap()
}
