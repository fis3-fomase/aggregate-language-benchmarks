package aggbench.scafi2.modes

import aggbench.scafi2.network.Network

final case class VerifyReport(results: IndexedSeq[Double])

object Verify {
  def run(network: Network, rounds: Int): VerifyReport = {
    (1 to rounds).foreach(_ => network.step())
    VerifyReport(network.lastResults)
  }
}
