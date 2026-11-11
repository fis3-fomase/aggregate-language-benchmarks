package aggbench.scafi3

class JvmProbesSuite extends munit.FunSuite:
  test("measures cpu time and live heap"):
    assert(PlatformProbes.cpuNs().isDefined)
    assert(PlatformProbes.liveBytes().isDefined)

  test("counts the bytes allocated by the running thread"):
    val before = PlatformProbes.allocatedBytes().getOrElse(fail("allocated bytes unavailable"))
    val block = Array.ofDim[Byte](1 << 20)
    val after = PlatformProbes.allocatedBytes().getOrElse(fail("allocated bytes unavailable"))
    assert(after - before >= block.length)
