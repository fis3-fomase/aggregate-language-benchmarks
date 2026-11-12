package aggbench.protelis.workload

import aggbench.protelis.network.ExportMap
import aggbench.protelis.network.InMemoryMessaging
import aggbench.protelis.network.Messaging
import aggbench.protelis.network.Network
import aggbench.protelis.programs.ProgramParams
import aggbench.protelis.programs.loadProgram
import aggbench.protelis.sensors.sensors
import aggbench.protelis.topology.Topology

/** A [workload] deployed on a [topology]: builds fresh networks running the same parsed program. */
class Scenario(
    val topology: Topology,
    val workload: Workload,
) {
    private val program = loadProgram(workload.benchmark)
    private val params = ProgramParams.from(workload.params)

    /** A fresh network delivering messages with [messaging]; its sensors are read now. */
    fun <Payload : Any> network(messaging: Messaging<Payload>): Network<Payload> =
        Network(topology, program, topology.sensors(workload.params.payloadLength), params, messaging)

    /** A fresh network delivering messages in memory, as used for measurements. */
    fun network(): Network<ExportMap> = network(InMemoryMessaging)
}
