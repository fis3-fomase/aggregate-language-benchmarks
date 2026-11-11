package aggbench.scafi3.modes

import aggbench.scafi3.{Envelope, Network, Report, Topology}
import it.unibo.scafi.message.Export

/** `comm` mode: the messages every node sent in the last of `warmupRounds` rounds. */
object Comm:
  /** ScaFi 3 envelopes holding borer-CBOR values, as sent by `scafi3-distributed`. */
  val WireFormat = "scafi3-borer-cbor"

  def run(network: Network, topology: Topology, warmupRounds: Int): Report.Comm =
    val _ = network.run(warmupRounds)
    val nodes = topology.devices
      .zip(network.lastSent)
      .map((node, sent) => describe(node, topology.neighbors(node), sent))
    Report.Comm(WireFormat, nodes)

  /** Serializes the message addressed to each neighbor: exports may override it per device. */
  def describe(sender: Int, neighbors: Seq[Int], sent: Option[Export[Int]]): Report.NodeMessages =
    sent.fold(silent(neighbors.size)) { outgoing =>
      val frames = neighbors.map(neighbor => Envelope.encode(sender, outgoing(neighbor)))
      val reference = frames.headOption.getOrElse(Envelope.encode(sender, outgoing.default))
      val (_, message) = Envelope.decode(reference)
      Report.NodeMessages(
        entries = message.paths.size,
        maxDepth = message.paths.map(_.size).maxOption.getOrElse(0),
        bytesTo = frames.map(_.length),
        broadcastable = frames.forall(_.sameElements(reference)),
      )
    }

  private def silent(neighbors: Int): Report.NodeMessages =
    Report.NodeMessages(entries = 0, maxDepth = 0, Seq.fill(neighbors)(0), broadcastable = true)
