package aggbench.scafi3.modes

import aggbench.scafi3.Report

class TimingSuite extends munit.FunSuite:
  private def timed(probes: RecordingProbes): Report.Timing =
    Timing.run(
      ModesFixture.counters(),
      warmupRounds = 3,
      measureRounds = 5,
      repetitions = 2,
      probes,
    )

  test("times the cold round and one window per repetition"):
    val report = timed(RecordingProbes())
    assertEquals(report.coldRoundNs, 10L)
    assertEquals(report.samples, Seq.fill(2)(Report.Sample(wallNs = 10L, cpuNs = Some(10L))))

  test("collects garbage before every window, outside of it"):
    val probes = RecordingProbes()
    val _ = timed(probes)
    val window = Seq("gc", "wall", "cpu", "wall", "cpu")
    assertEquals(probes.events.toSeq, Seq("wall", "wall") ++ window ++ window)

  test("the checksum covers the cold, warm-up and measured rounds"):
    val cold = 1 * 4
    val warmup = (2 + 3) * 4
    val window = (3 to 7).sum * 4
    assertEquals(timed(RecordingProbes()).checksum, (cold + warmup + 2 * window).toDouble)

  test("reports null cpu time when the platform cannot measure it"):
    val report = timed(RecordingProbes(measuresCpu = false))
    assert(report.samples.forall(_.cpuNs.isEmpty))
