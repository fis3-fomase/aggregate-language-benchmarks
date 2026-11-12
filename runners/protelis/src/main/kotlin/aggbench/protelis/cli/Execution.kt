package aggbench.protelis.cli

import aggbench.protelis.modes.Mode
import aggbench.protelis.modes.comm
import aggbench.protelis.modes.memory
import aggbench.protelis.modes.timing
import aggbench.protelis.modes.verify
import aggbench.protelis.output.RunnerOutput
import aggbench.protelis.probes.JvmProbes
import aggbench.protelis.probes.Probes
import aggbench.protelis.topology.Topology
import aggbench.protelis.workload.Scenario

/** Loads the topology of the [invocation] and runs the requested mode. */
fun execute(
    invocation: Invocation,
    probes: Probes = JvmProbes,
): RunnerOutput {
    val scenario = Scenario(Topology.load(invocation.topologyPath), invocation.workload)
    val plan = invocation.plan
    return when (invocation.mode) {
        Mode.VERIFY -> scenario.verify(plan.measureRounds)
        Mode.TIMING -> scenario.timing(plan, probes)
        Mode.MEMORY -> scenario.memory(plan, probes)
        Mode.COMM -> scenario.comm(plan.warmupRounds)
    }
}
