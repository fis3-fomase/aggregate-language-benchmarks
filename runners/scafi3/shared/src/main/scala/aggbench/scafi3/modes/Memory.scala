package aggbench.scafi3.modes

import aggbench.scafi3.{Network, Probes, Report}

/** `memory` mode: heap retained by a warmed-up network, bytes allocated by its rounds, peak RSS. */
object Memory:
  def run(
      buildNetwork: () => Network,
      warmupRounds: Int,
      measureRounds: Int,
      probes: Probes,
  ): Report.Memory =
    probes.collectGarbage()
    val baseline = probes.liveBytes()
    val network = buildNetwork()
    val _ = network.run(warmupRounds)
    probes.collectGarbage()
    val retainedBytes = probes.liveBytes().zip(baseline).map(_ - _)
    val allocationStart = probes.allocatedBytes()
    val _ = network.run(measureRounds)
    val allocatedBytes = probes.allocatedBytes().zip(allocationStart).map(_ - _)
    Report.Memory(retainedBytes, allocatedBytes, probes.peakRssKib())
