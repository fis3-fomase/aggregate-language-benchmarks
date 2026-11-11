package aggbench.scafi3

import it.unibo.scafi.message.{Codable, Codables}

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
