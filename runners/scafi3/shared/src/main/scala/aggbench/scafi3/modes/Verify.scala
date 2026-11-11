package aggbench.scafi3.modes

import aggbench.scafi3.Network

/** `verify` mode: the device results after `rounds` steps of a fresh network. */
object Verify:
  def run(network: Network, rounds: Int): IndexedSeq[Double] =
    Iterator.fill(rounds)(network.step()).reduce((_, latest) => latest)
