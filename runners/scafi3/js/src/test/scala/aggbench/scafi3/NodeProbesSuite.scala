package aggbench.scafi3

import scala.scalajs.js

class NodeProbesSuite extends munit.FunSuite:
  test("measures cpu time, and live heap when gc is exposed"):
    assert(PlatformProbes.cpuNs().isDefined)
    assert(PlatformProbes.liveBytes().isDefined)

  test("cannot count allocated bytes"):
    assertEquals(PlatformProbes.allocatedBytes(), None)

  test("cpu time is the cpu usage of the main thread"):
    val ours = PlatformProbes.cpuNs().getOrElse(fail("cpu time unavailable"))
    val usage = js.Dynamic.global.process.threadCpuUsage()
    val thread = (usage.user.asInstanceOf[Double] + usage.system.asInstanceOf[Double]) * 1000
    assert(ours <= thread && thread - ours < 50_000_000, s"$ours ns vs $thread ns")
