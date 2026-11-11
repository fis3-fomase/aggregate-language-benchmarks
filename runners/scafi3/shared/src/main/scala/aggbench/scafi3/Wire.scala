package aggbench.scafi3

import io.bullet.borer.{Cbor as BorerCbor, Decoder, Encoder}
import it.unibo.scafi.message.{BinaryCodable, Codable, Codables}

/** How the values exchanged by the programs are represented inside ScaFi 3 messages. */
sealed trait Wire:
  type Scalar
  type Vector
  def scalar: Codable[Double, Scalar]
  def vector: Codable[IArray[Double], Vector]

object Wire:
  /** Values travel by reference, without serialization: the cheapest path of the API. */
  object InMemory extends Wire:
    type Scalar = Double
    type Vector = IArray[Double]
    val scalar: Codable[Double, Double] = Codables.forInMemoryCommunications
    val vector: Codable[IArray[Double], IArray[Double]] = Codables.forInMemoryCommunications

  /** Values are CBOR-encoded with borer, the codec of ScaFi 3's distributed runtime. */
  object Cbor extends Wire:
    type Scalar = Array[Byte]
    type Vector = Array[Byte]
    val scalar: BinaryCodable[Double] = borerCodable
    val vector: BinaryCodable[IArray[Double]] = borerCodable

  def borerCodable[A: {Encoder, Decoder}]: BinaryCodable[A] = new BinaryCodable[A]:
    override def encode(value: A): Array[Byte] = BorerCbor.encode(value).toByteArray
    override def decode(bytes: Array[Byte]): A = BorerCbor.decode(bytes).to[A].value

  private given Encoder[IArray[Double]] =
    Encoder.forArray[Double].contramap(IArray.genericWrapArray(_).toArray)

  private given Decoder[IArray[Double]] = Decoder.forArray[Double].map(IArray.unsafeFromArray)
