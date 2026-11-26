package aggbench.collektive.cli

import aggbench.collektive.modes.Mode
import aggbench.collektive.modes.comm
import aggbench.collektive.modes.memory
import aggbench.collektive.modes.timing
import aggbench.collektive.modes.verify
import aggbench.collektive.output.RunnerOutput
import aggbench.collektive.probes.Probes
import aggbench.collektive.probes.platformProbes
import aggbench.collektive.topology.Topology
import aggbench.collektive.workload.Scenario

/** Loads the topology of the [invocation] and runs the requested mode. */
fun execute(
    invocation: Invocation,
    probes: Probes = platformProbes,
): RunnerOutput {
    val scenario = Scenario(Topology.load(invocation.topologyPath), invocation.workload, invocation.profile)
    val plan = invocation.plan
    return when (invocation.mode) {
        Mode.VERIFY -> scenario.verify(plan.measureRounds)
        Mode.TIMING -> scenario.timing(plan, probes)
        Mode.MEMORY -> scenario.memory(plan, probes)
        Mode.COMM -> scenario.comm(plan.warmupRounds)
    }
}
