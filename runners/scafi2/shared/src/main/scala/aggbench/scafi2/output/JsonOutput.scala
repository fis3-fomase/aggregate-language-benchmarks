package aggbench.scafi2.output

import aggbench.scafi2.modes._

object JsonOutput {
  def render(report: Report): String = ujson.write(toJson(report))

  private def toJson(report: Report): ujson.Obj = report match {
    case VerifyReport(results) =>
      ujson.Obj("mode" -> Mode.Verify.name, "results" -> results.map(finiteOrNull))
    case TimingReport(coldRoundNanos, samples, checksum) =>
      ujson.Obj(
        "mode" -> Mode.Timing.name,
        "cold_round_ns" -> coldRoundNanos.toDouble,
        "samples" -> samples.map(sample =>
          ujson
            .Obj("wall_ns" -> sample.wallNanos.toDouble, "cpu_ns" -> countOrNull(sample.cpuNanos))
        ),
        "checksum" -> checksum
      )
    case MemoryReport(retainedBytes, allocatedBytes, peakRssKib) =>
      ujson.Obj(
        "mode" -> Mode.Memory.name,
        "retained_bytes" -> countOrNull(retainedBytes),
        "allocated_bytes" -> countOrNull(allocatedBytes),
        "peak_rss_kib" -> countOrNull(peakRssKib)
      )
    case CommReport(wireFormat, nodes) =>
      ujson.Obj(
        "mode" -> Mode.Comm.name,
        "wire_format" -> wireFormat,
        "nodes" -> nodes.map(node =>
          ujson.Obj(
            "entries" -> node.entries,
            "max_depth" -> node.maxDepth,
            "bytes_to" -> node.bytesTo,
            "broadcastable" -> node.broadcastable
          )
        )
      )
  }

  private def finiteOrNull(value: Double): ujson.Value =
    if (value.isNaN || value.isInfinite) ujson.Null else ujson.Num(value)

  private def countOrNull(count: Option[Long]): ujson.Value =
    count.fold[ujson.Value](ujson.Null)(value => ujson.Num(value.toDouble))
}
