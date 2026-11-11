package aggbench.scafi3

import aggbench.scafi3.modes.Verify
import upickle.default.{read, write, Reader}

class ConformanceSuite extends munit.FunSuite:
  import ConformanceSuite.*

  private val conformance =
    read[Conformance](TextFiles.read(s"${ConformanceFiles.directory}/cases.json"))

  for testCase <- conformance.cases do
    test(testCase.id):
      val results = Verify.run(networkFor(testCase), testCase.rounds).results
      assertEquals(results.size, testCase.expected.size)
      results.zip(testCase.expected).zipWithIndex.foreach { case ((actual, expected), node) =>
        assert(
          conformance.tolerance.accepts(actual, expected),
          s"node $node: expected $expected, got $actual",
        )
      }

  private def networkFor(testCase: Case): Network =
    val topology = Topology.load(s"${ConformanceFiles.directory}/${testCase.topology}")
    val benchmark = Benchmark.withId(testCase.benchmark).getOrElse(fail(testCase.benchmark))
    val params = Params.fromJson(write(testCase.params)).fold(fail(_), identity)
    Network(topology, benchmark, params, Wire.InMemory)

object ConformanceSuite:
  final case class Tolerance(relative: Double, absolute: Double) derives Reader:
    /** `None` stands for +infinity, both in the golden values and in the reports. */
    def accepts(actual: Option[Double], expected: Option[Double]): Boolean =
      (actual, expected) match
        case (Some(obtained), Some(value)) =>
          (obtained - value).abs <= (relative * obtained.abs.max(value.abs)).max(absolute)
        case _ => actual == expected

  final case class Case(
      id: String,
      topology: String,
      benchmark: String,
      params: ujson.Value,
      rounds: Int,
      expected: Seq[Option[Double]],
  ) derives Reader

  final case class Conformance(tolerance: Tolerance, cases: Seq[Case]) derives Reader
