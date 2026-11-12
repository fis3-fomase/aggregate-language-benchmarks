package aggbench.scafi3

import scala.util.{Failure, Success, Try}

import aggbench.scafi3.modes.{Comm, Memory, Timing, Verify}

/** One invocation of the runner contract: parses, measures, prints, and returns the exit code. */
object Runner:
  val Succeeded = 0
  val Failed = 1
  val UsageError = 2

  def run(args: Seq[String], probes: Probes, stdout: String => Unit, stderr: String => Unit): Int =
    Cli.parse(args) match
      case Left(usage) =>
        stderr(usage)
        UsageError
      case Right(config) =>
        Try(execute(config, probes)) match
          case Success(report) =>
            stdout(report.toJson)
            Succeeded
          case Failure(error) =>
            stderr(s"scafi3 runner failed: $error")
            Failed

  private def execute(config: RunConfig, probes: Probes): Report =
    val topology = Topology.load(config.topology)
    def network(wire: Wire) = Network(topology, config.benchmark, config.params, wire)
    config.mode match
      case Mode.Verify => Verify.run(network(Wire.InMemory), config.measureRounds)
      case Mode.Timing =>
        Timing.run(
          network(Wire.InMemory),
          config.warmupRounds,
          config.measureRounds,
          config.repetitions,
          probes,
        )
      case Mode.Memory =>
        Memory.run(() => network(Wire.InMemory), config.warmupRounds, config.measureRounds, probes)
      case Mode.Comm => Comm.run(network(Wire.Cbor), topology, config.warmupRounds)
