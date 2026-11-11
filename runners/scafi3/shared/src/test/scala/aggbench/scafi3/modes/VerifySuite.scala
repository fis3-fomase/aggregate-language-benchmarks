package aggbench.scafi3.modes

import aggbench.scafi3.{Benchmark, Network, Params, Wire}

class VerifySuite extends munit.FunSuite:
  test("reports the results of the last round"):
    assertEquals(Verify.run(ModesFixture.counters(), rounds = 6).results, Seq.fill(4)(Some(6.0)))

  test("reports unreachable distances as null"):
    val network = Network(ModesFixture.isolatedNodes, Benchmark.Gradient, Params(), Wire.InMemory)
    assertEquals(Verify.run(network, rounds = 2).results, Seq(Some(0.0), None, None, None))
