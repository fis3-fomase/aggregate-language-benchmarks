package aggbench.collektive.modes

import aggbench.collektive.network.Network
import aggbench.collektive.output.TimingOutput
import aggbench.collektive.output.TimingSample
import aggbench.collektive.probes.Probes
import aggbench.collektive.workload.Scenario

private const val PRIMING_ROUNDS = 2

/**
 * Times the first round of the process, warms up for the remaining warm-up rounds, then times
 * [RoundPlan.repetitions] windows of [RoundPlan.measureRounds] rounds, each starting from a fresh, primed network.
 */
fun Scenario.timing(
    plan: RoundPlan,
    probes: Probes,
): TimingOutput {
    val network = network()
    val coldStart = probes.wallNanos()
    var checksum = network.step()
    val coldRoundNanos = probes.wallNanos() - coldStart
    repeat(plan.warmupRounds - 1) { checksum += network.step() }
    val samples =
        List(plan.repetitions) {
            network.reset()
            repeat(PRIMING_ROUNDS) { network.step() }
            probes.collectGarbage()
            network.measureWindow(plan.measureRounds, probes).also { checksum += it.checksum }.sample
        }
    return TimingOutput(coldRoundNanos, samples, checksum)
}

private class Window(
    val sample: TimingSample,
    val checksum: Double,
)

private fun Network<*>.measureWindow(
    rounds: Int,
    probes: Probes,
): Window {
    val wallStart = probes.wallNanos()
    val cpuStart = probes.cpuNanos()
    var checksum = 0.0
    repeat(rounds) { checksum += step() }
    val wallNanos = probes.wallNanos() - wallStart
    val cpuNanos = probes.cpuNanos()?.let { cpuEnd -> cpuStart?.let { cpuEnd - it } }
    return Window(TimingSample(wallNanos, cpuNanos), checksum)
}
