package aggbench.scafi2.modes

import aggbench.scafi2.network.Network
import aggbench.scafi2.platform.Probes

object Timing {
  private val PrimingRounds = 2

  final private case class Window(sample: TimingSample, checksum: Double)

  def run(
      network: Network,
      warmupRounds: Int,
      measureRounds: Int,
      repetitions: Int,
      probes: Probes
  ): TimingReport = {
    val coldStart = probes.wallNanos()
    val coldChecksum = network.step()
    val coldRoundNanos = probes.wallNanos() - coldStart
    val warmUpChecksum = Rounds.run(network, warmupRounds - 1)
    val windows = Seq.fill(repetitions)(measure(network, measureRounds, probes))
    TimingReport(
      coldRoundNanos = coldRoundNanos,
      samples = windows.map(_.sample),
      checksum = coldChecksum + warmUpChecksum + windows.map(_.checksum).sum
    )
  }

  private def measure(network: Network, rounds: Int, probes: Probes): Window = {
    network.reset()
    Rounds.run(network, PrimingRounds)
    probes.collectGarbage()
    val wallStart = probes.wallNanos()
    val cpuStart = probes.cpuNanos()
    val checksum = Rounds.run(network, rounds)
    val wallNanos = probes.wallNanos() - wallStart
    val cpuNanos = probes.cpuNanos().zip(cpuStart).map { case (end, start) => end - start }
    Window(TimingSample(wallNanos, cpuNanos), checksum)
  }
}
