package aggbench.scafi3

import it.unibo.scafi.message.{Export, Import, ValueTree}
import it.unibo.scafi.runtime.network.NetworkManager

/** In-memory link layer of one device: the network delivers into it what neighbors sent. */
final class Mailbox(override val localId: Int) extends NetworkManager:
  override type DeviceId = Int

  private var inbox = Map.empty[Int, ValueTree]
  private var outbox = Option.empty[Export[Int]]

  /** The export sent in the last round, if any round ran. */
  def lastSent: Option[Export[Int]] = outbox

  override def send(message: Export[Int]): Unit = outbox = Some(message)

  override def receive: Import[Int] = Import(inbox)

  override def deliverableReceived(from: Int, message: ValueTree): Unit =
    inbox = inbox.updated(from, message)
