package aggbench.scafi2

import scala.util.Try

import aggbench.scafi2.cli.{CommandLine, RunConfig}
import aggbench.scafi2.modes._
import aggbench.scafi2.network.Network
import aggbench.scafi2.platform.{HostFiles, Probes}
import aggbench.scafi2.topology.Topology

/** Why a run produced no report, and the exit status that tells the orchestrator. */
sealed abstract class Failure(val exitCode: Int) {
  def message: String
}

final case class UsageError(message: String) extends Failure(exitCode = 2)

final case class RunFailure(message: String) extends Failure(exitCode = 1)

object Runner {
  def run(arguments: Seq[String], probes: Probes): Either[Failure, Report] =
    for {
      config <- CommandLine.parse(arguments).left.map(UsageError(_))
      report <- Try(execute(config, probes)).toEither.left.map(error => RunFailure(error.toString))
    } yield report

  private def execute(config: RunConfig, probes: Probes): Report = {
    val topology = Topology.fromJson(HostFiles.readText(config.topology))
    def buildNetwork() = Network.build(topology, config.benchmark, config.params)
    config.mode match {
      case Mode.Verify => Verify.run(buildNetwork(), config.measureRounds)
      case Mode.Timing =>
        Timing.run(
          buildNetwork(),
          config.warmupRounds,
          config.measureRounds,
          config.repetitions,
          probes
        )
      case Mode.Memory =>
        Memory.run(() => buildNetwork(), config.warmupRounds, config.measureRounds, probes)
      case Mode.Comm => Comm.run(buildNetwork(), config.warmupRounds)
    }
  }
}
