package aggbench.scafi3.modes

import aggbench.scafi3.{Benchmark, ConformanceFiles, Network, Params, Topology, Wire}

object ModesFixture:
  /** Four isolated nodes: the state counter of every node is the number of rounds run. */
  val isolatedNodes: Topology =
    Topology.load(s"${ConformanceFiles.directory}/topologies/kreg_n4_k0_s7.json")

  val meshed: Topology =
    Topology.load(s"${ConformanceFiles.directory}/topologies/kreg_n16_k4_s7.json")

  def counters(): Network = Network(isolatedNodes, Benchmark.StateCounter, Params(), Wire.InMemory)
