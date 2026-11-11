package aggbench.scafi3

import scala.util.Try

import upickle.default.{read, Reader}
import upickle.implicits.{allowUnknownKeys, key}

/** Structural parameters of the parametric workloads (ignored by the others). */
@allowUnknownKeys(false)
final case class Params(
    depth: Int = 8,
    width: Int = 4,
    branches: Int = 4,
    @key("payload_len") payloadLen: Int = 1,
) derives Reader:
  /** Depth of the binary branch tree that separates `branches` domains, `ceil(log2(branches))`. */
  def branchLevels: Int = Integer.SIZE - Integer.numberOfLeadingZeros(branches - 1)

  private def clamped: Params =
    Params(atLeastOne(depth), atLeastOne(width), atLeastOne(branches), atLeastOne(payloadLen))

  private def atLeastOne(value: Int): Int = value.max(1)

object Params:
  /** Parses the `--params` JSON object, clamping values lower than one to one. */
  def fromJson(json: String): Either[String, Params] =
    Try(read[Params](json)).toEither.left.map(_.getMessage).map(_.clamped)
