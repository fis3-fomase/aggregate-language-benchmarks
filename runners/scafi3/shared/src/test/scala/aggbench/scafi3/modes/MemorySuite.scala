package aggbench.scafi3.modes

import aggbench.scafi3.Report

class MemorySuite extends munit.FunSuite:
  test("reports the bytes retained by the network and allocated while measuring"):
    val probes = RecordingProbes(
      live = Iterator(1_000L, 1_500L),
      allocated = Iterator(10L, 70L),
      peakRss = Some(4096L),
    )
    val report =
      Memory.run(() => ModesFixture.counters(), warmupRounds = 3, measureRounds = 5, probes)
    assertEquals(report, Report.Memory(Some(500L), Some(60L), peakRssKib = Some(4096L)))

  test("builds the network between the two heap readings"):
    val probes = RecordingProbes()
    val build = () =>
      probes.events += "build"
      ModesFixture.counters()
    val _ = Memory.run(build, warmupRounds = 1, measureRounds = 1, probes)
    assertEquals(
      probes.events.toSeq,
      Seq("gc", "live", "build", "gc", "live", "allocated", "allocated", "peak"),
    )

  test("reports null when the platform cannot measure"):
    val report = Memory.run(() => ModesFixture.counters(), 1, 1, RecordingProbes())
    assertEquals(report, Report.Memory(None, None, None))
