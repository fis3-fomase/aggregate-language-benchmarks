package aggbench.scafi3

import upickle.default.{write, Writer}
import upickle.implicits.key

/** The single JSON object a run prints (`spec/schemas/runner-output.schema.json`). */
@key("mode")
sealed trait Report derives Writer:
  def toJson: String = write(this)

object Report:
  @key("verify")
  final case class Verify(results: Seq[Option[Double]]) extends Report

  @key("timing")
  final case class Timing(
      @key("cold_round_ns") coldRoundNs: Long,
      samples: Seq[Sample],
      checksum: Double,
  ) extends Report

  @key("memory")
  final case class Memory(
      @key("retained_bytes") retainedBytes: Option[Long],
      @key("allocated_bytes") allocatedBytes: Option[Long],
      @key("peak_rss_kib") peakRssKib: Option[Long],
  ) extends Report

  @key("comm")
  final case class Comm(
      @key("wire_format") wireFormat: String,
      nodes: Seq[NodeMessages],
  ) extends Report

  /** One timed window: N nodes times R rounds. */
  final case class Sample(
      @key("wall_ns") wallNs: Long,
      @key("cpu_ns") cpuNs: Option[Long],
  ) derives Writer

  /** The messages a node sent in the last round. */
  final case class NodeMessages(
      entries: Int,
      @key("max_depth") maxDepth: Int,
      @key("bytes_to") bytesTo: Seq[Int],
      broadcastable: Boolean,
  ) derives Writer
