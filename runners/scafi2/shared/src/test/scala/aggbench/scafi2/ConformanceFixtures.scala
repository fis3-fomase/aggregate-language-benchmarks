package aggbench.scafi2

import aggbench.scafi2.platform.HostFiles
import aggbench.scafi2.topology.Topology
import upickle.default.{macroR, read, Reader}

final case class Tolerance(relative: Double, absolute: Double) {
  def accepts(expected: Double, actual: Double): Boolean =
    math.abs(expected - actual) <=
      math.max(relative * math.max(math.abs(expected), math.abs(actual)), absolute)
}

final case class ConformanceCase(
    id: String,
    topology: String,
    benchmark: String,
    params: ujson.Obj,
    rounds: Int,
    expected: Seq[Option[Double]]
)

final case class ConformanceFixtures(tolerance: Tolerance, cases: Seq[ConformanceCase])

object ConformanceFixtures {
  implicit private val toleranceReader: Reader[Tolerance] = macroR
  implicit private val caseReader: Reader[ConformanceCase] = macroR
  implicit private val fixturesReader: Reader[ConformanceFixtures] = macroR

  def load(): ConformanceFixtures = read[ConformanceFixtures](readFixture("cases.json"))

  def topologyOf(testCase: ConformanceCase): Topology = topology(testCase.topology)

  def topology(relativePath: String): Topology = Topology.fromJson(readFixture(relativePath))

  private def readFixture(relativePath: String): String =
    HostFiles.readText(s"${ConformancePaths.directory}/$relativePath")
}
