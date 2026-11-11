package aggbench.scafi2.modes

import aggbench.scafi2.network.Network

object Verify {
  def run(network: Network, rounds: Int): VerifyReport = {
    Rounds.run(network, rounds)
    VerifyReport(network.lastResults)
  }
}
