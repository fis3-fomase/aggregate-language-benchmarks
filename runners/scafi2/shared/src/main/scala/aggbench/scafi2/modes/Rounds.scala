package aggbench.scafi2.modes

import aggbench.scafi2.network.Network

private[modes] object Rounds {

  /** Runs `count` steps (none when `count <= 0`) and returns the sum of their checksums. */
  def run(network: Network, count: Int): Double = Iterator.fill(count)(network.step()).sum
}
