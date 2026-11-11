package aggbench.collektive.workload

import aggbench.collektive.network.InMemoryMessaging
import aggbench.collektive.network.Messaging
import aggbench.collektive.network.Network
import aggbench.collektive.programs.program
import aggbench.collektive.sensors.sensors
import aggbench.collektive.topology.Topology

/** A [workload] deployed on a [topology]: builds fresh networks sharing the immutable inputs. */
class Scenario(
    val topology: Topology,
    val workload: Workload,
) {
    private val program = workload.program()
    private val sensors = topology.sensors(workload.params.payloadLength)

    /** A fresh network delivering messages with [messaging]. */
    fun <Payload> network(messaging: Messaging<Payload>): Network<Payload> = Network(topology, program, sensors, messaging)

    /** A fresh network delivering messages in memory, as used for measurements. */
    fun network(): Network<Any?> = network(InMemoryMessaging)
}
