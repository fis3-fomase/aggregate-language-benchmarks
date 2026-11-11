package aggbench.scafi2.network

import aggbench.scafi2.programs.{BenchmarkProgram, Programs}
import aggbench.scafi2.programs.ScafiIncarnation._
import aggbench.scafi2.topology.Topology
import aggbench.scafi2.workload.{Benchmark, Params}

/** Synchronous, double-buffered network of ScaFi 2 devices.
  *
  * ScaFi 2 keeps a device's state inside the export it produced in its previous round, so each
  * device receives its own previous export next to the ones of its neighbours.
  */
final class Network private (
    val topology: Topology,
    program: BenchmarkProgram,
    sensors: IndexedSeq[DeviceSensors]
) {
  private val devices = topology.devices
  private val neighbourhoods = devices.map(device => device +: topology.neighbors(device))
  private var outbox: IndexedSeq[Option[EXPORT]] = Vector.empty
  private var results: IndexedSeq[Double] = Vector.empty

  reset()

  def lastResults: IndexedSeq[Double] = results

  def messages: IndexedSeq[Option[EXPORT]] = outbox

  /** Runs one round on every device and returns the sum of the finite results. */
  def step(): Double = {
    val exports = devices.map(device => program.round(contextOf(device)))
    outbox = exports.map(Some(_))
    results = exports.map(_.root[Double]())
    results.filter(isFinite).sum
  }

  def reset(): Unit = {
    outbox = devices.map(_ => None)
    results = Vector.empty
  }

  private def contextOf(device: Int): CONTEXT = factory.context(
    selfId = device,
    exports = neighbourhoods(device).flatMap(peer => outbox(peer).map(peer -> _)).toMap,
    lsens = sensors(device).local,
    nbsens = sensors(device).neighbouring
  )

  private def isFinite(value: Double): Boolean = !value.isNaN && !value.isInfinite
}

object Network {
  def build(topology: Topology, benchmark: Benchmark, params: Params): Network =
    new Network(
      topology = topology,
      program = Programs.of(benchmark, params),
      sensors = Sensors.of(topology, params.payloadLength)
    )
}
