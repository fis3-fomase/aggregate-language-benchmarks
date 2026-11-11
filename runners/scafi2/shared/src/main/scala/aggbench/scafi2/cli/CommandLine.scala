package aggbench.scafi2.cli

import aggbench.scafi2.modes.Mode
import aggbench.scafi2.workload.{Benchmark, Params}
import mainargs.{ParserForClass, TokensReader}

object CommandLine {
  implicit private object BenchmarkReader extends TokensReader.Simple[Benchmark] {
    override def shortName: String = "name"
    override def read(tokens: Seq[String]): Either[String, Benchmark] =
      named(tokens)(Benchmark.fromName, "benchmark")
  }

  implicit private object ModeReader extends TokensReader.Simple[Mode] {
    override def shortName: String = "mode"
    override def read(tokens: Seq[String]): Either[String, Mode] =
      named(tokens)(Mode.fromName, "mode")
  }

  implicit private object ParamsReader extends TokensReader.Simple[Params] {
    override def shortName: String = "json"
    override def read(tokens: Seq[String]): Either[String, Params] = Params.parse(tokens.last)
  }

  private val ProgramName = "scafi2-runner"
  private val parser = ParserForClass[RunConfig]

  /** Parses the runner arguments; `Left` carries the usage error to report. */
  def parse(arguments: Seq[String]): Either[String, RunConfig] =
    parser
      .constructEither(arguments, autoPrintHelpAndExit = None, customName = ProgramName)
      .flatMap(validateRounds)

  private def named[A](tokens: Seq[String])(
      lookup: String => Option[A],
      kind: String
  ): Either[String, A] =
    lookup(tokens.last).toRight(s"unknown $kind '${tokens.last}'")

  private def validateRounds(config: RunConfig): Either[String, RunConfig] =
    if (config.warmupRounds < 0) Left("--warmup-rounds must be >= 0")
    else if (config.measureRounds < 1) Left("--measure-rounds must be >= 1")
    else if (config.repetitions < 1) Left("--repetitions must be >= 1")
    else Right(config)
}
