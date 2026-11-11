package aggbench.scafi3

import aggbench.scafi3.modes.Verify
import upickle.default.{read, write, Reader}

class ConformanceSuite extends munit.FunSuite:
  import ConformanceSuite.*

  private val conformance =
    read[Conformance](TextFiles.read(s"${ConformanceFiles.directory}/cases.json"))

  private val covered = Set(
    Benchmark.Noop,
    Benchmark.StateCounter,
    Benchmark.NbrMin,
    Benchmark.Gradient,
    Benchmark.Channel,
    Benchmark.CallDepth,
    Benchmark.CommWidth,
    Benchmark.DomainBranch,
  )

  for testCase <- conformance.cases if covered.exists(_.id == testCase.benchmark) do
    test(testCase.id):
      val results = Verify.run(networkFor(testCase), testCase.rounds)
      assertEquals(results.size, testCase.expected.size)
      results.zip(testCase.expected).zipWithIndex.foreach { case ((actual, expected), node) =>
        assert(
          conformance.tolerance.accepts(actual, expected),
          s"node $node: expected ${expected.getOrElse("+inf")}, got $actual",
        )
      }

  private def networkFor(testCase: Case): Network =
    val topology = Topology.load(s"${ConformanceFiles.directory}/${testCase.topology}")
    val benchmark = Benchmark.withId(testCase.benchmark).getOrElse(fail(testCase.benchmark))
    val params = Params.fromJson(write(testCase.params)).fold(fail(_), identity)
    Network(topology, benchmark, params, Wire.InMemory)

object ConformanceSuite:
  final case class Tolerance(relative: Double, absolute: Double) derives Reader:
    def accepts(actual: Double, expected: Option[Double]): Boolean = expected match
      case None        => actual == Double.PositiveInfinity
      case Some(value) =>
        math.abs(actual - value) <= math.max(relative * math.max(actual.abs, value.abs), absolute)

  final case class Case(
      id: String,
      topology: String,
      benchmark: String,
      params: ujson.Value,
      rounds: Int,
      expected: Seq[Option[Double]],
  ) derives Reader

  final case class Conformance(tolerance: Tolerance, cases: Seq[Case]) derives Reader
