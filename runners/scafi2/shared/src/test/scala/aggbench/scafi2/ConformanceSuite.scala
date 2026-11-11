package aggbench.scafi2

import aggbench.scafi2.modes.Verify
import aggbench.scafi2.network.Network
import aggbench.scafi2.workload.{Benchmark, Params}

class ConformanceSuite extends munit.FunSuite {
  private val fixtures = ConformanceFixtures.load()
  private val implementedBenchmarks = Set("noop", "state_counter", "nbr_min", "gradient", "channel", "call_depth", "comm_width", "domain_branch", "vector_payload")

  fixtures.cases.filter(c => implementedBenchmarks(c.benchmark)).foreach { testCase =>
    test(testCase.id) {
      val benchmark = Benchmark
        .fromName(testCase.benchmark)
        .getOrElse(fail(s"unknown benchmark ${testCase.benchmark}"))
      val params = Params.fromJson(testCase.params).fold(message => fail(message), identity)
      val network = Network.build(ConformanceFixtures.topologyOf(testCase), benchmark, params)

      val results = Verify.run(network, testCase.rounds).results

      assertEquals(results.size, testCase.expected.size)
      results.zip(testCase.expected).zipWithIndex.foreach { case ((actual, expected), node) =>
        val matches = expected.fold(actual == Double.PositiveInfinity) { value =>
          fixtures.tolerance.accepts(value, actual)
        }
        assert(matches, s"node $node: expected ${expected.getOrElse("+inf")}, got $actual")
      }
    }
  }
}
