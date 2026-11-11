package aggbench.scafi2.modes

import aggbench.scafi2.ConformanceFixtures
import aggbench.scafi2.comm.ExportCodec
import aggbench.scafi2.network.Network
import aggbench.scafi2.topology.Topology
import aggbench.scafi2.workload.{Benchmark, Params}

class CommSuite extends munit.FunSuite {
  private val regular = ConformanceFixtures.topology("topologies/kreg_n16_k4_s7.json")
  private val isolated = ConformanceFixtures.topology("topologies/kreg_n4_k0_s7.json")

  private def commOf(
      topology: Topology,
      benchmark: Benchmark,
      params: Params = Params.Defaults,
      warmupRounds: Int = 3
  ): (Network, CommReport) = {
    val network = Network.build(topology, benchmark, params)
    (network, Comm.run(network, warmupRounds))
  }

  test("every device broadcasts the same message to all its neighbours") {
    val (_, report) = commOf(regular, Benchmark.Gradient)

    assertEquals(report.wireFormat, ExportCodec.WireFormat)
    assertEquals(report.nodes.map(_.bytesTo.size), regular.neighbors.map(_.size))
    report.nodes.foreach { node =>
      assertEquals(node.bytesTo.distinct.size, 1)
      assert(node.broadcastable)
    }
  }

  test("message sizes are the length of the encoded export") {
    val (network, report) = commOf(regular, Benchmark.Gradient)

    val encodedSizes = network.messages.zipWithIndex.collect { case (Some(message), device) =>
      ExportCodec.encode(device, message).length
    }
    assertEquals(report.nodes.map(_.bytesTo.head), encodedSizes)
  }

  test("gradient exports hold the root, the shared distance, its fold and two neighbour reads") {
    val (_, report) = commOf(regular, Benchmark.Gradient)

    report.nodes.foreach(node => assertEquals((node.entries, node.maxDepth), (5, 3)))
  }

  test("call_depth paths grow with the number of nested alignments") {
    val (_, report) = commOf(regular, Benchmark.CallDepth, Params.Defaults.copy(depth = 5))

    report.nodes.foreach(node => assertEquals(node.maxDepth, 4 + 2))
  }

  test("devices without neighbours describe the message they would broadcast") {
    val (_, report) = commOf(isolated, Benchmark.NbrMin)

    report.nodes.foreach { node =>
      assertEquals(node.bytesTo, Seq.empty[Int])
      assert(node.entries > 0)
    }
  }

  test("no message exists before the first round") {
    val (_, report) = commOf(regular, Benchmark.Gradient, warmupRounds = 0)

    report.nodes.zip(regular.neighbors).foreach { case (node, neighbours) =>
      assertEquals(node, NodeMessage(0, 0, neighbours.map(_ => 0), broadcastable = true))
    }
  }
}
