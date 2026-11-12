package aggbench.scafi3

class NativeProbesSuite extends munit.FunSuite:
  test("cannot measure live or allocated bytes exactly"):
    assertEquals(PlatformProbes.liveBytes(), None)
    assertEquals(PlatformProbes.allocatedBytes(), None)
