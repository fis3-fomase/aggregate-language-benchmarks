package aggbench.scafi2.workload

import scala.util.Try

/** Structural parameters of the parametric workloads (ignored by the others). */
final case class Params(depth: Int, width: Int, branches: Int, payloadLength: Int)

object Params {
  private val MinimumValue = 1
  private val DepthKey = "depth"
  private val WidthKey = "width"
  private val BranchesKey = "branches"
  private val PayloadLengthKey = "payload_len"
  private val KnownKeys = Set(DepthKey, WidthKey, BranchesKey, PayloadLengthKey)

  val Defaults: Params = Params(depth = 8, width = 4, branches = 4, payloadLength = 1)

  def parse(text: String): Either[String, Params] =
    Try(ujson.read(text)).toEither.left
      .map(error => s"params is not valid JSON: ${error.getMessage}")
      .flatMap(fromJson)

  def fromJson(json: ujson.Value): Either[String, Params] =
    for {
      fields <- json.objOpt.toRight(s"params must be a JSON object, got $json")
      _ <- rejectUnknownKeys(fields.keySet)
      depth <- valueOf(fields, DepthKey, Defaults.depth)
      width <- valueOf(fields, WidthKey, Defaults.width)
      branches <- valueOf(fields, BranchesKey, Defaults.branches)
      payloadLength <- valueOf(fields, PayloadLengthKey, Defaults.payloadLength)
    } yield Params(depth, width, branches, payloadLength)

  private def rejectUnknownKeys(keys: collection.Set[String]): Either[String, Unit] = {
    val unknown = keys.diff(KnownKeys)
    if (unknown.isEmpty) Right(())
    else Left(s"unknown parameter(s): ${unknown.toSeq.sorted.mkString(", ")}")
  }

  private def valueOf(
      fields: collection.Map[String, ujson.Value],
      key: String,
      default: Int
  ): Either[String, Int] =
    fields
      .get(key)
      .fold[Either[String, Int]](Right(default))(integer(key, _))
      .map(math.max(MinimumValue, _))

  private def integer(key: String, value: ujson.Value): Either[String, Int] =
    value.numOpt
      .filter(number => number.isWhole && number.abs <= Int.MaxValue)
      .map(_.toInt)
      .toRight(s"parameter $key must be an integer, got $value")
}
