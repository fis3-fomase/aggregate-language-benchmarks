package aggbench.collektive.modes

import aggbench.collektive.output.VerifyOutput
import aggbench.collektive.workload.Scenario

/** Runs [rounds] steps on a fresh network and reports the results of the last one. */
fun Scenario.verify(rounds: Int): VerifyOutput {
    val network = network()
    repeat(rounds) { network.step() }
    return VerifyOutput(network.results.map { result -> result.takeIf(Double::isFinite) })
}
