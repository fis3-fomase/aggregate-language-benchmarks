package aggbench.scafi2.platform

/** Measurement probes of the hosting runtime; `None` marks a quantity it cannot measure exactly. */
trait Probes {

  /** Monotonic clock, in nanoseconds. */
  def wallNanos(): Long

  /** CPU time (user + system) of the thread running the rounds, in nanoseconds. */
  def cpuNanos(): Option[Long]

  /** Full garbage collection. */
  def collectGarbage(): Unit

  /** Bytes currently allocated on the heap. */
  def liveBytes(): Option[Long]

  /** Bytes allocated since the process started (monotonic). */
  def allocatedBytes(): Option[Long]

  /** Peak resident set of the process in KiB: read the same way on every platform. */
  def peakRssKib(): Option[Long] = PeakRss.read()
}

object Probes {

  /** Change of an optional reading, available only when both readings are. */
  def delta(end: Option[Long], start: Option[Long]): Option[Long] =
    end.zip(start).map { case (after, before) => after - before }
}
