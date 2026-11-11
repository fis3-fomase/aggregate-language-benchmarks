package aggbench.scafi3

import mainargs.{arg, main, ParserForClass, TokensReader}

/** One invocation of the runner, as described by its command line. */
@main
final case class RunConfig(
    @arg(doc = "Path of the topology JSON file")
    topology: String,
    @arg(doc = "Workload to run")
    benchmark: Benchmark,
    @arg(doc = "JSON object with the workload parameters")
    params: Params = Params(),
    @arg(doc = "Rounds executed before measuring (>= 0)")
    warmupRounds: Int,
    @arg(doc = "Rounds per measured sample, or rounds to run in verify mode (>= 1)")
    measureRounds: Int,
    @arg(doc = "Number of timing samples (>= 1)")
    repetitions: Int,
    @arg(doc = "Measurement protocol: verify, timing, memory or comm")
    mode: Mode,
)

object Cli:
  /** Parses the runner arguments; `Left` holds the usage error to report. */
  def parse(args: Seq[String]): Either[String, RunConfig] =
    ParserForClass[RunConfig]
      .constructEither(args, autoPrintHelpAndExit = None)
      .flatMap(validated)

  private def validated(config: RunConfig): Either[String, RunConfig] =
    if config.warmupRounds < 0 then Left("--warmup-rounds must be >= 0")
    else if config.measureRounds < 1 then Left("--measure-rounds must be >= 1")
    else if config.repetitions < 1 then Left("--repetitions must be >= 1")
    else Right(config)

  private given TokensReader.Simple[Benchmark] = lookup("benchmark", Benchmark.withId)

  private given TokensReader.Simple[Mode] = lookup("mode", Mode.withId)

  private given TokensReader.Simple[Params] with
    def shortName: String = "json"
    def read(tokens: Seq[String]): Either[String, Params] = Params.fromJson(tokens.last)

  private def lookup[A](kind: String, withId: String => Option[A]): TokensReader.Simple[A] =
    new TokensReader.Simple[A]:
      def shortName: String = kind
      def read(tokens: Seq[String]): Either[String, A] =
        withId(tokens.last).toRight(s"unknown $kind '${tokens.last}'")
