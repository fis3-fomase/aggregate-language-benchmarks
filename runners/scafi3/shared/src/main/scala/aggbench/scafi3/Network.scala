package aggbench.scafi3

import it.unibo.scafi.message.{Export, ValueTree}
import it.unibo.scafi.runtime.ScafiEngine

/** Synchronous, double-buffered network: what devices send in a step is delivered at the next. */
final class Network(topology: Topology, sensors: IndexedSeq[Sensors], program: Program):
  import Network.Device

  private var devices: IndexedSeq[Device] = spawnDevices()

  /** Runs one round on every device in ascending order, returning the device results. */
  def step(): IndexedSeq[Double] =
    val results = devices.map(_.engine.cycle())
    deliverSentMessages()
    results

  /** Runs `rounds` steps, returning the sum of their checksums. */
  def run(rounds: Int): Double = Iterator.fill(rounds)(step()).map(Network.checksum).sum

  /** Drops every state and message: the next step behaves like the first one. */
  def reset(): Unit = devices = spawnDevices()

  /** What each device sent in the last step (`None` before the first step). */
  def lastSent: IndexedSeq[Option[Export[Int]]] = devices.map(_.mailbox.lastSent)

  private def deliverSentMessages(): Unit =
    for
      (sender, id) <- devices.zipWithIndex
      sent <- sender.mailbox.lastSent
      neighbor <- topology.neighbors(id)
    do devices(neighbor).mailbox.deliverableReceived(id, sent(neighbor))

  private def spawnDevices(): IndexedSeq[Device] = topology.devices.map(spawn)

  private def spawn(id: Int): Device =
    val mailbox = Mailbox(id)
    val engine = ScafiEngine[Int, DeviceContext, Mailbox, Double](
      mailbox,
      (link: Mailbox, previousSelfMessages: ValueTree) =>
        DeviceContext(link.localId, link.receive, previousSelfMessages, sensors(id)),
    )(program)
    Device(mailbox, engine)

object Network:
  /** Sum of the finite results of a step: printing it keeps the work from being elided. */
  def checksum(results: IndexedSeq[Double]): Double = results.iterator.filter(_.isFinite).sum

  final private case class Device(
      mailbox: Mailbox,
      engine: ScafiEngine[Int, DeviceContext, Mailbox, Double],
  )

  def apply(topology: Topology, benchmark: Benchmark, params: Params, wire: Wire): Network =
    new Network(
      topology,
      topology.devices.map(Sensors.of(topology, params)),
      Programs(params, wire).of(benchmark),
    )
