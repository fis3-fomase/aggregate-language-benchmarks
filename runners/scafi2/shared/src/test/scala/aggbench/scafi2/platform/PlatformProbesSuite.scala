package aggbench.scafi2.platform

class PlatformProbesSuite extends munit.FunSuite {
  test("the wall clock is monotonic") {
    val first = PlatformProbes.wallNanos()
    val second = PlatformProbes.wallNanos()

    assert(second >= first)
  }

  test("process cpu time is measured and never decreases") {
    val first = PlatformProbes.cpuNanos()
    (1 to 100000).map(_.toString).mkString.length
    val second = PlatformProbes.cpuNanos()

    assert(first.isDefined)
    assert(second.get >= first.get)
  }

  test("live heap bytes are measured after a full collection") {
    PlatformProbes.collectGarbage()

    assert(PlatformProbes.liveBytes().exists(_ > 0))
  }
}
