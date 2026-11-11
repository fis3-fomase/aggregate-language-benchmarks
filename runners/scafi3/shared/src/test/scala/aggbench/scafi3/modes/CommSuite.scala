package aggbench.scafi3.modes

import aggbench.scafi3.{Benchmark, Network, Params, Report, Wire}
import it.unibo.scafi.message.{Export, InvocationCoordinate, Path, ValueTree}

class CommSuite extends munit.FunSuite:
  private val topology = ModesFixture.meshed

  private def comm(benchmark: Benchmark, params: Params = Params()): Report.Comm =
    Comm.run(Network(topology, benchmark, params, Wire.Cbor), topology, warmupRounds = 3)

  test("identifies the ScaFi 3 borer CBOR wire format"):
    assertEquals(comm(Benchmark.Gradient).wireFormat, "scafi3-borer-cbor")

  test("sizes the message sent to every neighbor"):
    val nodes = comm(Benchmark.Gradient).nodes
    assertEquals(nodes.map(_.bytesTo.size), topology.neighbors.map(_.size))
    assert(nodes.flatMap(_.bytesTo).forall(_ > 0))

  test("a share exchanges one value under a one-token path, broadcast to every neighbor"):
    val node = comm(Benchmark.Gradient).nodes.head
    assertEquals((node.entries, node.maxDepth, node.broadcastable), (1, 1, true))

  test("evolve keeps its state local: nothing is serialized"):
    assert(comm(Benchmark.StateCounter).nodes.forall(_.entries == 0))

  test("every nesting level of call_depth adds a token to the path"):
    val node = comm(Benchmark.CallDepth, Params(depth = 16)).nodes.head
    assertEquals((node.entries, node.maxDepth), (1, 16))

  test("comm_width sends one entry per exchange"):
    val node = comm(Benchmark.CommWidth, Params(width = 4)).nodes.head
    assertEquals((node.entries, node.maxDepth), (4, 2))

  test("vector_payload serializes the whole vector"):
    val short = comm(Benchmark.VectorPayload, Params(payloadLen = 1)).nodes.head.bytesTo.head
    val long = comm(Benchmark.VectorPayload, Params(payloadLen = 64)).nodes.head.bytesTo.head
    assert(long - short >= 63 * java.lang.Double.BYTES / 2, s"$short bytes vs $long bytes")

  test("nothing is sent before the first round"):
    val nodes =
      Comm.run(Network(topology, Benchmark.Gradient, Params(), Wire.Cbor), topology, 0).nodes
    assertEquals(
      nodes.head,
      Report.NodeMessages(0, 0, Seq.fill(topology.neighbors.head.size)(0), true),
    )

  private val path = Path(InvocationCoordinate("exchange", 0))
  private def tree(value: Double) = ValueTree(Map(path -> Wire.Cbor.scalar.encode(value)))

  test("sizes the message actually addressed to each neighbor"):
    val sent = Export(tree(1.0), Map(2 -> tree(0.1)))
    val node = Comm.describe(sender = 0, neighbors = Seq(1, 2), sent = Some(sent))
    assert(node.bytesTo(1) > node.bytesTo(0), node.bytesTo.toString)
    assert(!node.broadcastable)

  test("byte-identical overrides can still be broadcast"):
    val sent = Export(tree(1.0), Map(1 -> tree(1.0), 2 -> tree(1.0)))
    assert(Comm.describe(sender = 0, neighbors = Seq(1, 2), sent = Some(sent)).broadcastable)

  test("a node without neighbors describes the message it would broadcast"):
    val node =
      Comm.describe(sender = 0, neighbors = Seq.empty, sent = Some(Export(tree(1.0), Map.empty)))
    assertEquals(
      (node.entries, node.maxDepth, node.bytesTo, node.broadcastable),
      (1, 1, Seq.empty, true),
    )
