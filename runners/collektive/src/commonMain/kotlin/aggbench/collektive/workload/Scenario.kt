package aggbench.collektive.workload

import aggbench.collektive.network.InMemoryMessaging
import aggbench.collektive.network.Messaging
import aggbench.collektive.network.Network
import aggbench.collektive.programs.program
import aggbench.collektive.sensors.sensors
import aggbench.collektive.topology.Topology
import it.unibo.collektive.aggregate.alignment.PerformanceProfile

/** A [workload] deployed on a [topology]: builds fresh networks running the same program. */
class Scenario(
    val topology: Topology,
    val workload: Workload,
) {
    private val program = workload.program()

    /** A fresh network aligning with [performanceProfile] and delivering messages with [messaging]; its sensors are read now. */
    fun <Payload> network(
        messaging: Messaging<Payload>,
        performanceProfile: PerformanceProfile,
    ): Network<Payload> = Network(topology, program, topology.sensors(workload.params.payloadLength), messaging, performanceProfile)

    /** A fresh network delivering messages in memory, as used for measurements. */
    fun network(): Network<Any?> = network(InMemoryMessaging, PerformanceProfile.ForSimulation)
}
