package aggbench.scafi3

class BenchmarkSuite extends munit.FunSuite:
  test("benchmarks are identified by their contract names"):
    assertEquals(
      Benchmark.values.map(_.id).toSeq,
      Seq(
        "noop",
        "state_counter",
        "nbr_min",
        "gradient",
        "channel",
        "call_depth",
        "comm_width",
        "domain_branch",
        "vector_payload",
      ),
    )

  test("looks benchmarks up by name"):
    assertEquals(Benchmark.withId("domain_branch"), Some(Benchmark.DomainBranch))
    assertEquals(Benchmark.withId("fibonacci"), None)
