package aggbench.scafi2.platform

class AllocatedBytesSuite extends munit.FunSuite {
  test("the jvm counts the bytes allocated by the running thread") {
    val before = PlatformProbes.allocatedBytes()
    val allocation = Array.fill(1024)(new Array[Byte](1024))
    val after = PlatformProbes.allocatedBytes()

    assert(allocation.nonEmpty)
    assert(after.get - before.get >= 1024L * 1024L)
  }
}
