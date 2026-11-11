package aggbench.scafi3

class SensorsSuite extends munit.FunSuite:
  private val line = Topology.load(s"${ConformanceFiles.directory}/topologies/line_n10_s7.json")
  private val sensorsOf = Sensors.of(line, Params(payloadLen = 3))

  test("flags sources and targets"):
    assert(sensorsOf(0).isSource && !sensorsOf(0).isTarget)
    assert(sensorsOf(5).isTarget && !sensorsOf(5).isSource)
    assert(!sensorsOf(1).isSource && !sensorsOf(1).isTarget)

  test("senses the edge weight towards each neighbor and zero towards itself"):
    assertEquals(sensorsOf(1).distances, Map(0 -> 1.0, 1 -> 0.0, 2 -> 1.3))

  test("the payload of node i holds (i + 1) + 0.001 x at index x"):
    assertEquals(sensorsOf(4).payload.toSeq, Seq(5.0, 5.001, 5.002))
