package aggbench.scafi2.modes

import aggbench.scafi2.ConformanceFixtures
import aggbench.scafi2.network.Network
import aggbench.scafi2.workload.{Benchmark, Params}

class TimingSuite extends munit.FunSuite {
  private val isolatedDevices = ConformanceFixtures.topology("topologies/kreg_n4_k0_s7.json")

  private def counterNetwork() =
    Network.build(isolatedDevices, Benchmark.StateCounter, Params.Defaults)

  test("checksum covers the cold, warm-up and measured rounds but not the priming ones") {
    val report = Timing.run(
      counterNetwork(),
      warmupRounds = 3,
      measureRounds = 2,
      repetitions = 2,
      new FakeProbes
    )

    val coldRound = 4 * 1
    val warmUpRounds = 4 * (2 + 3)
    val measuredRoundsAfterPriming = 4 * (3 + 4)
    assertEquals(
      report.checksum,
      (coldRound + warmUpRounds + 2 * measuredRoundsAfterPriming).toDouble
    )
  }

  test("takes one sample per repetition, each after a garbage collection") {
    val probes = new FakeProbes
    val report =
      Timing.run(counterNetwork(), warmupRounds = 0, measureRounds = 5, repetitions = 3, probes)

    assertEquals(report.samples.size, 3)
    assertEquals(probes.collections, 3)
  }

  test("reports the elapsed wall and cpu time of each window") {
    val probes = new FakeProbes(wallStep = 1000L, cpuStep = Some(500L))
    val report =
      Timing.run(counterNetwork(), warmupRounds = 1, measureRounds = 2, repetitions = 2, probes)

    assertEquals(report.coldRoundNanos, 1000L)
    assertEquals(
      report.samples,
      Seq.fill(2)(TimingSample(wallNanos = 1000L, cpuNanos = Some(500L)))
    )
  }

  test("reports a missing cpu clock as unavailable") {
    val probes = new FakeProbes(cpuStep = None)
    val report =
      Timing.run(counterNetwork(), warmupRounds = 1, measureRounds = 1, repetitions = 1, probes)

    assertEquals(report.samples.map(_.cpuNanos), Seq(None))
  }
}
