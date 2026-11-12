package aggbench.scafi3

/** Platform measurement hooks; `None` when a quantity cannot be measured exactly. */
trait Probes:
  /** Monotonic clock, in nanoseconds. */
  def wallNs(): Long

  /** CPU time (user + system) of the thread running the rounds, in nanoseconds. */
  def cpuNs(): Option[Long]

  /** Runs a full collection, or nothing on runtimes without a collector. */
  def collectGarbage(): Unit

  /** Bytes currently allocated on the heap. */
  def liveBytes(): Option[Long]

  /** Bytes allocated since the process started (monotonic). */
  def allocatedBytes(): Option[Long]

  /** Peak resident set of the process in KiB: read the same way on every platform. */
  def peakRssKib(): Option[Long] = PeakRss.read()
