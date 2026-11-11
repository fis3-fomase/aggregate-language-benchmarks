package aggbench.scafi3

class NodeProbesSuite extends munit.FunSuite:
  test("measures cpu time, and live heap when gc is exposed"):
    assert(PlatformProbes.cpuNs().isDefined)
    assert(PlatformProbes.liveBytes().isDefined)

  test("cannot count allocated bytes"):
    assertEquals(PlatformProbes.allocatedBytes(), None)
