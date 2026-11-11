package aggbench.scafi3

class CliSuite extends munit.FunSuite:
  private val required = Seq(
    "--topology",
    "topology.json",
    "--benchmark",
    "call_depth",
    "--warmup-rounds",
    "3",
    "--measure-rounds",
    "5",
    "--repetitions",
    "2",
    "--mode",
    "comm",
  )

  private def withFlag(flag: String, value: String): Seq[String] =
    val index = required.indexOf(flag)
    if index < 0 then required ++ Seq(flag, value) else required.updated(index + 1, value)

  test("parses a complete command line"):
    assertEquals(
      Cli.parse(required ++ Seq("--params", """{"depth": 16}""")),
      Right(
        RunConfig(
          topology = "topology.json",
          benchmark = Benchmark.CallDepth,
          params = Params(depth = 16),
          warmupRounds = 3,
          measureRounds = 5,
          repetitions = 2,
          mode = Mode.Comm,
        )
      ),
    )

  test("parameters default to the empty object"):
    assertEquals(Cli.parse(required).map(_.params), Right(Params()))

  test("accepts zero warm-up rounds"):
    assertEquals(Cli.parse(withFlag("--warmup-rounds", "0")).map(_.warmupRounds), Right(0))

  test("reads every mode by name"):
    val modes = Seq("verify", "timing", "memory", "comm").map(name =>
      Cli.parse(withFlag("--mode", name)).map(_.mode)
    )
    assertEquals(modes, Mode.values.toSeq.map(Right(_)))

  test("rejects unknown flags"):
    assert(Cli.parse(required ++ Seq("--target-id", "scafi3/jvm")).isLeft)

  test("rejects missing flags"):
    assert(Cli.parse(required.drop(2)).isLeft)

  test("rejects unknown benchmarks and modes"):
    assert(Cli.parse(withFlag("--benchmark", "fibonacci")).isLeft)
    assert(Cli.parse(withFlag("--mode", "profile")).isLeft)

  test("rejects malformed or unknown parameters"):
    assert(Cli.parse(withFlag("--params", "{depth: 1}")).isLeft)
    assert(Cli.parse(withFlag("--params", """{"size": 1}""")).isLeft)

  test("rejects round counts out of range"):
    assert(Cli.parse(withFlag("--warmup-rounds", "-1")).isLeft)
    assert(Cli.parse(withFlag("--measure-rounds", "0")).isLeft)
    assert(Cli.parse(withFlag("--repetitions", "0")).isLeft)
    assert(Cli.parse(withFlag("--repetitions", "many")).isLeft)
