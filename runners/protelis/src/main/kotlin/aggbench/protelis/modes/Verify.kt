package aggbench.protelis.modes

import aggbench.protelis.output.VerifyOutput
import aggbench.protelis.workload.Scenario

/** Runs [rounds] steps on a fresh network and returns the per-device results of the last round. */
fun Scenario.verify(rounds: Int): VerifyOutput {
    val network = network()
    repeat(rounds) { network.step() }
    return VerifyOutput(network.results.map { value -> value.takeIf(Double::isFinite) })
}
