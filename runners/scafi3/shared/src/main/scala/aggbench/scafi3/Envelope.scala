package aggbench.scafi3

import it.unibo.scafi.message.{BinaryCodable, ValueTree}
import it.unibo.scafi.runtime.network.CodableInstances.given

/** What ScaFi 3's socket runtime transmits to a neighbor: the pair (sender id, value tree). */
object Envelope:
  private given BinaryCodable[Int] = Wire.borerCodable

  private val codable = summon[BinaryCodable[(Int, ValueTree)]]

  def encode(sender: Int, message: ValueTree): Array[Byte] = codable.encode((sender, message))

  def decode(bytes: Array[Byte]): (Int, ValueTree) = codable.decode(bytes)
