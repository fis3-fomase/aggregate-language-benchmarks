package aggbench.scafi3

class PlatformProbesSuite extends munit.FunSuite:
  private def busyWork(): Long = (1L to 2_000_000L).foldLeft(0L)(_ ^ _)

  test("the wall clock never goes backwards"):
    val before = PlatformProbes.wallNs()
    assert(busyWork() >= 0)
    assert(PlatformProbes.wallNs() >= before)

  test("process cpu time, when available, advances with work"):
    val before = PlatformProbes.cpuNs()
    assert(busyWork() >= 0)
    before.zip(PlatformProbes.cpuNs()).foreach((start, end) => assert(end >= start))

  test("live bytes, when available, are positive after a collection"):
    PlatformProbes.collectGarbage()
    PlatformProbes.liveBytes().foreach(bytes => assert(bytes > 0))
