package aggbench.scafi2

import aggbench.scafi2.modes.{CommReport, FakeProbes, MemoryReport, TimingReport, VerifyReport}

class RunnerSuite extends munit.FunSuite {
  private val topologyPath = s"${ConformancePaths.directory}/topologies/kreg_n16_k4_s7.json"

  private def argumentsFor(mode: String, topology: String = topologyPath): Seq[String] = Seq(
    "--topology" -> topology,
    "--benchmark" -> "gradient",
    "--params" -> "{}",
    "--warmup-rounds" -> "3",
    "--measure-rounds" -> "5",
    "--repetitions" -> "2",
    "--mode" -> mode
  ).flatMap { case (flag, value) => Seq(flag, value) }

  private def run(arguments: Seq[String]) =
    Runner.run(arguments, new FakeProbes(liveReadings = Seq(Some(0L), Some(1L))))

  test("verify mode reports the results of the last round") {
    val report = run(argumentsFor("verify"))

    assert(clue(report).exists {
      case VerifyReport(results) => results.size == 16; case _ => false
    })
  }

  test("timing mode reports one sample per repetition") {
    val report = run(argumentsFor("timing"))

    assert(clue(report).exists {
      case TimingReport(_, samples, _) => samples.size == 2; case _ => false
    })
  }

  test("memory mode reports the retained bytes") {
    assert(clue(run(argumentsFor("memory"))).exists(_.isInstanceOf[MemoryReport]))
  }

  test("comm mode describes every device") {
    val report = run(argumentsFor("comm"))

    assert(clue(report).exists { case CommReport(_, nodes) => nodes.size == 16; case _ => false })
  }

  test("usage errors exit with status 2") {
    val outcome = run(argumentsFor("verify") :+ "--unknown")

    assertEquals(outcome.left.map(_.exitCode), Left(2))
  }

  test("an unreadable topology exits with status 1") {
    val outcome =
      run(argumentsFor("verify", topology = s"${ConformancePaths.directory}/missing.json"))

    assertEquals(outcome.left.map(_.exitCode), Left(1))
  }
}
