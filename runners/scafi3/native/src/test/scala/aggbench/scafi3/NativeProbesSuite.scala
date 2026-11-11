package aggbench.scafi3

class NativeProbesSuite extends munit.FunSuite:
  test("measures the process cpu time, not the wall time"):
    val wallBefore = PlatformProbes.wallNs()
    val cpuBefore = PlatformProbes.cpuNs().getOrElse(fail("cpu time unavailable"))
    Thread.sleep(200)
    val idleCpu = PlatformProbes.cpuNs().getOrElse(fail("cpu time unavailable")) - cpuBefore
    val elapsed = PlatformProbes.wallNs() - wallBefore
    assert(idleCpu < elapsed / 2, s"cpu $idleCpu ns while sleeping $elapsed ns")

  test("cannot measure live or allocated bytes exactly"):
    assertEquals(PlatformProbes.liveBytes(), None)
    assertEquals(PlatformProbes.allocatedBytes(), None)
