package aggbench.scafi2.platform

/** Measurement probes of the hosting runtime; `None` marks a quantity it cannot measure exactly. */
trait Probes {

  /** Monotonic clock, in nanoseconds. */
  def wallNanos(): Long

  /** CPU time (user + system) consumed by the whole process, in nanoseconds. */
  def cpuNanos(): Option[Long]

  /** Full garbage collection. */
  def collectGarbage(): Unit

  /** Bytes currently allocated on the heap. */
  def liveBytes(): Option[Long]

  /** Bytes allocated since the process started (monotonic). */
  def allocatedBytes(): Option[Long]
}
