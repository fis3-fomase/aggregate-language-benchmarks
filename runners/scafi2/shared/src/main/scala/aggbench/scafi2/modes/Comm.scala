package aggbench.scafi2.modes

import aggbench.scafi2.comm.ExportCodec
import aggbench.scafi2.network.Network
import aggbench.scafi2.programs.ScafiIncarnation.EXPORT

object Comm {

  /** A ScaFi 2 device sends the very same export to all of its neighbours. */
  private val Broadcastable = true

  def run(network: Network, warmupRounds: Int): CommReport = {
    Rounds.run(network, warmupRounds)
    val nodes = network.messages.zip(network.topology.neighbors).zipWithIndex.map {
      case ((message, neighbours), device) =>
        describe(device, message, neighbours.size)
    }
    CommReport(ExportCodec.WireFormat, nodes)
  }

  private def describe(device: Int, message: Option[EXPORT], neighbours: Int): NodeMessage = {
    val entries = message.fold(0)(_.paths.size)
    val maxDepth = message.fold(0)(_.paths.keys.map(_.path.size).max)
    val bytes = message.fold(0)(ExportCodec.encode(device, _).length)
    NodeMessage(entries, maxDepth, Seq.fill(neighbours)(bytes), Broadcastable)
  }
}
