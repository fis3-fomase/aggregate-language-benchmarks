package aggbench.scafi2.modes

/** Outcome of one mode, printed as the single stdout line of the runner. */
sealed trait Report

final case class VerifyReport(results: IndexedSeq[Double]) extends Report

final case class TimingSample(wallNanos: Long, cpuNanos: Option[Long])

final case class TimingReport(coldRoundNanos: Long, samples: Seq[TimingSample], checksum: Double)
    extends Report

final case class MemoryReport(
    retainedBytes: Option[Long],
    allocatedBytes: Option[Long],
    peakRssKib: Option[Long]
) extends Report

final case class NodeMessage(entries: Int, maxDepth: Int, bytesTo: Seq[Int], broadcastable: Boolean)

final case class CommReport(wireFormat: String, nodes: Seq[NodeMessage]) extends Report
