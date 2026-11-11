package aggbench.scafi3

class TopologySuite extends munit.FunSuite:
  private val line = Topology.load(s"${ConformanceFiles.directory}/topologies/line_n10_s7.json")

  test("reads nodes, sources and targets"):
    assertEquals(line.nodes, 10)
    assertEquals(line.sources, Set(0))
    assertEquals(line.targets, Set(5))

  test("reads neighbors and edge weights"):
    assertEquals(line.neighbors(1), IndexedSeq(0, 2))
    assertEquals(line.weights(1), IndexedSeq(1.0, 1.3))

  test("enumerates devices by node index"):
    assertEquals(line.devices, 0 until 10)
