package aggbench.scafi3.modes

import aggbench.scafi3.{Network, Probes, Report}

/** `timing` mode: the cold round, then one timed window of `measureRounds` per repetition. */
object Timing:
  /** Steps run after a reset so that every inbox is primed before measuring. */
  private val PrimingSteps = 2

  final private case class Window(sample: Report.Sample, checksum: Double)

  def run(
      network: Network,
      warmupRounds: Int,
      measureRounds: Int,
      repetitions: Int,
      probes: Probes,
  ): Report.Timing =
    val coldStart = probes.wallNs()
    val coldChecksum = network.run(1)
    val coldRoundNs = probes.wallNs() - coldStart
    val warmupChecksum = network.run((warmupRounds - 1).max(0))
    val windows = Seq.fill(repetitions)(measureWindow(network, measureRounds, probes))
    Report.Timing(
      coldRoundNs,
      windows.map(_.sample),
      coldChecksum + warmupChecksum + windows.map(_.checksum).sum,
    )

  private def measureWindow(network: Network, rounds: Int, probes: Probes): Window =
    network.reset()
    val _ = network.run(PrimingSteps)
    probes.collectGarbage()
    val wallStart = probes.wallNs()
    val cpuStart = probes.cpuNs()
    val checksum = network.run(rounds)
    val wallNs = probes.wallNs() - wallStart
    val cpuNs = probes.cpuNs().zip(cpuStart).map(_ - _)
    Window(Report.Sample(wallNs, cpuNs), checksum)
