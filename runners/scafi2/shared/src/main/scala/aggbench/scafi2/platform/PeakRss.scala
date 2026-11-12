package aggbench.scafi2.platform

import scala.util.Try

/** Peak resident set of this process, as Linux reports it in `/proc/self/status`. */
object PeakRss {
  private val StatusFile = "/proc/self/status"
  private val PeakField = "VmHWM:"

  /** The `VmHWM` value (KiB) of a `/proc/<pid>/status` text, if present. */
  def parse(status: String): Option[Long] =
    status.linesIterator
      .collectFirst { case line if line.startsWith(PeakField) => line.stripPrefix(PeakField) }
      .map(_.trim.takeWhile(_.isDigit))
      .filter(_.nonEmpty)
      .map(_.toLong)

  /** Peak resident set in KiB, or `None` where `/proc` cannot be read. */
  def read(): Option[Long] = Try(HostFiles.readText(StatusFile)).toOption.flatMap(parse)
}
