package aggbench.collektive.modes

import aggbench.collektive.output.MemoryOutput
import aggbench.collektive.probes.Probes
import aggbench.collektive.workload.Scenario

/**
 * Measures the live bytes a network retains after [RoundPlan.warmupRounds] rounds,
 * the bytes allocated by [RoundPlan.measureRounds] more rounds, and the peak resident set.
 */
fun Scenario.memory(
    plan: RoundPlan,
    probes: Probes,
): MemoryOutput {
    probes.collectGarbage()
    val baseline = probes.liveBytes()
    val network = network()
    repeat(plan.warmupRounds) { network.step() }
    probes.collectGarbage()
    val retained = probes.liveBytes().since(baseline)
    val allocationStart = probes.allocatedBytes()
    repeat(plan.measureRounds) { network.step() }
    val allocated = probes.allocatedBytes().since(allocationStart)
    return MemoryOutput(retained, allocated, probes.peakRssKib())
}
