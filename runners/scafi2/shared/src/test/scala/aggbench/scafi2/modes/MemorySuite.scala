package aggbench.scafi2.modes

import aggbench.scafi2.ConformanceFixtures
import aggbench.scafi2.network.Network
import aggbench.scafi2.workload.{Benchmark, Params}

class MemorySuite extends munit.FunSuite {
  private val topology = ConformanceFixtures.topology("topologies/kreg_n16_k4_s7.json")

  private def buildNetwork() = Network.build(topology, Benchmark.Gradient, Params.Defaults)

  test("retained bytes are the live heap growth across building and warming up the network") {
    val probes = new FakeProbes(liveReadings = Seq(Some(1000L), Some(5000L)))
    val report = Memory.run(() => buildNetwork(), warmupRounds = 3, measureRounds = 2, probes)

    assertEquals(report.retainedBytes, Some(4000L))
    assertEquals(probes.collections, 2)
  }

  test("allocated bytes cover the measured rounds") {
    val probes = new FakeProbes(liveReadings = Seq.fill(2)(None), allocatedStep = Some(640L))
    val report = Memory.run(() => buildNetwork(), warmupRounds = 3, measureRounds = 2, probes)

    assertEquals(report.allocatedBytes, Some(640L))
  }

  test("unavailable probes are reported as unavailable") {
    val probes = new FakeProbes(liveReadings = Seq(Some(1000L), None))
    val report = Memory.run(() => buildNetwork(), warmupRounds = 1, measureRounds = 1, probes)

    assertEquals(
      report,
      MemoryReport(retainedBytes = None, allocatedBytes = None, peakRssKib = None)
    )
  }

  test("the peak resident set of the process is reported") {
    val probes = new FakeProbes(liveReadings = Seq.fill(2)(None), peakRss = Some(4096L))
    val report = Memory.run(() => buildNetwork(), warmupRounds = 1, measureRounds = 1, probes)

    assertEquals(report.peakRssKib, Some(4096L))
  }

}
