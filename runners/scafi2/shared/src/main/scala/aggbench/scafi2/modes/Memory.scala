package aggbench.scafi2.modes

import aggbench.scafi2.network.Network
import aggbench.scafi2.platform.Probes

object Memory {
  def run(
      buildNetwork: () => Network,
      warmupRounds: Int,
      measureRounds: Int,
      probes: Probes
  ): MemoryReport = {
    probes.collectGarbage()
    val baseline = probes.liveBytes()
    val network = buildNetwork()
    Rounds.run(network, warmupRounds)
    probes.collectGarbage()
    val retained = Probes.delta(probes.liveBytes(), baseline)
    val allocatedBefore = probes.allocatedBytes()
    Rounds.run(network, measureRounds)
    val allocated = Probes.delta(probes.allocatedBytes(), allocatedBefore)
    MemoryReport(retainedBytes = retained, allocatedBytes = allocated, probes.peakRssKib())
  }
}
