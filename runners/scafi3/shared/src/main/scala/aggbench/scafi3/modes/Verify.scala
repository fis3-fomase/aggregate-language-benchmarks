package aggbench.scafi3.modes

import aggbench.scafi3.{Network, Report}

/** `verify` mode: the device results after `rounds` steps of a fresh network. */
object Verify:
  def run(network: Network, rounds: Int): Report.Verify =
    val results = Iterator.fill(rounds)(network.step()).reduce((_, latest) => latest)
    Report.Verify(results.map(Option(_).filter(_.isFinite)))
