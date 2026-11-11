package aggbench.scafi2.platform

class AllocatedBytesSuite extends munit.FunSuite {
  test("node cannot count allocated bytes exactly") {
    assertEquals(PlatformProbes.allocatedBytes(), None)
  }
}
