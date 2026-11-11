package aggbench.scafi3

import upickle.default.{read, Reader}

/** Static weighted graph the network runs on (`spec/schemas/topology.schema.json`). */
final case class Topology(
    nodes: Int,
    sources: Set[Int],
    targets: Set[Int],
    neighbors: IndexedSeq[IndexedSeq[Int]],
    weights: IndexedSeq[IndexedSeq[Double]],
) derives Reader:
  def devices: Range = 0 until nodes

object Topology:
  def load(path: String): Topology = read[Topology](TextFiles.read(path))
