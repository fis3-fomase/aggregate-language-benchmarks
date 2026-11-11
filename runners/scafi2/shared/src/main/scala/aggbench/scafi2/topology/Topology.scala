package aggbench.scafi2.topology

import upickle.default.{macroR, read, Reader}

/** Static weighted graph: device identifiers are the node indices `0 until nodes`. */
final case class Topology(
    nodes: Int,
    sources: Set[Int],
    targets: Set[Int],
    neighbors: IndexedSeq[IndexedSeq[Int]],
    weights: IndexedSeq[IndexedSeq[Double]]
) {
  require(neighbors.size == nodes, s"expected $nodes neighbor lists, got ${neighbors.size}")
  require(
    neighbors.map(_.size) == weights.map(_.size),
    "every neighbor must have exactly one weight"
  )

  def devices: Range = 0 until nodes

  def weightsOf(device: Int): Map[Int, Double] = neighbors(device).zip(weights(device)).toMap
}

object Topology {
  implicit private val reader: Reader[Topology] = macroR

  def fromJson(text: String): Topology = read[Topology](text)
}
