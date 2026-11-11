package aggbench.scafi2.cli

import aggbench.scafi2.modes.Mode
import aggbench.scafi2.workload.{Benchmark, Params}

class CommandLineSuite extends munit.FunSuite {
  private val required = Map(
    "--topology" -> "topology.json",
    "--benchmark" -> "gradient",
    "--warmup-rounds" -> "3",
    "--measure-rounds" -> "5",
    "--repetitions" -> "2",
    "--mode" -> "timing"
  )

  private def argumentsWith(overrides: (String, String)*): Seq[String] =
    (required ++ overrides).toSeq.flatMap { case (flag, value) => Seq(flag, value) }

  private def assertUsageError(arguments: Seq[String]): Unit =
    assert(CommandLine.parse(arguments).isLeft, s"expected a usage error for $arguments")

  test("parses a complete command line") {
    val parsed = CommandLine.parse(argumentsWith("--params" -> """{"depth": 3}"""))

    assertEquals(
      parsed,
      Right(
        RunConfig(
          topology = "topology.json",
          benchmark = Benchmark.Gradient,
          params = Params.Defaults.copy(depth = 3),
          warmupRounds = 3,
          measureRounds = 5,
          repetitions = 2,
          mode = Mode.Timing
        )
      )
    )
  }

  test("params default to the empty object") {
    assertEquals(CommandLine.parse(argumentsWith()).map(_.params), Right(Params.Defaults))
  }

  test("params lower than one are clamped to one") {
    val parsed = CommandLine.parse(argumentsWith("--params" -> """{"width": 0, "branches": -4}"""))

    assertEquals(parsed.map(_.params), Right(Params.Defaults.copy(width = 1, branches = 1)))
  }

  test("accepts every mode") {
    Seq("verify" -> Mode.Verify, "timing" -> Mode.Timing, "memory" -> Mode.Memory)
      .:+("comm" -> Mode.Comm)
      .foreach { case (name, mode) =>
        assertEquals(CommandLine.parse(argumentsWith("--mode" -> name)).map(_.mode), Right(mode))
      }
  }

  test("accepts zero warm-up rounds") {
    assertEquals(
      CommandLine.parse(argumentsWith("--warmup-rounds" -> "0")).map(_.warmupRounds),
      Right(0)
    )
  }

  test("rejects an unknown flag") {
    assertUsageError(argumentsWith() ++ Seq("--target-id", "scafi2/jvm"))
  }

  test("rejects an unknown benchmark") {
    assertUsageError(argumentsWith("--benchmark" -> "fibonacci"))
  }

  test("rejects an unknown mode") {
    assertUsageError(argumentsWith("--mode" -> "profile"))
  }

  test("rejects malformed params") {
    assertUsageError(argumentsWith("--params" -> "{depth: 3"))
  }

  test("rejects params that are not an object") {
    assertUsageError(argumentsWith("--params" -> "[1, 2]"))
  }

  test("rejects unknown params") {
    assertUsageError(argumentsWith("--params" -> """{"height": 3}"""))
  }

  test("rejects non-integer params") {
    assertUsageError(argumentsWith("--params" -> """{"depth": 2.5}"""))
  }

  test("rejects a missing required flag") {
    assertUsageError(argumentsWith().dropRight(2))
  }

  test("rejects non-numeric rounds") {
    assertUsageError(argumentsWith("--measure-rounds" -> "many"))
  }

  test("rejects negative warm-up rounds") {
    assertUsageError(argumentsWith("--warmup-rounds" -> "-1"))
  }

  test("rejects zero measure rounds") {
    assertUsageError(argumentsWith("--measure-rounds" -> "0"))
  }

  test("rejects zero repetitions") {
    assertUsageError(argumentsWith("--repetitions" -> "0"))
  }

  test("rejects positional arguments") {
    assertUsageError(argumentsWith() :+ "extra")
  }
}
