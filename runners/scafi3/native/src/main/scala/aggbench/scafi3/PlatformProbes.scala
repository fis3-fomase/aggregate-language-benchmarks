package aggbench.scafi3

import scala.scalanative.posix.time.{clock_gettime, timespec, CLOCK_PROCESS_CPUTIME_ID}
import scala.scalanative.posix.timeOps.timespecOps
import scala.scalanative.unsafe.stackalloc

/** Scala Native probes: Immix exposes neither live nor allocated byte counts. */
object PlatformProbes extends Probes:
  private val NanosPerSecond = 1_000_000_000L

  override def wallNs(): Long = System.nanoTime()

  override def cpuNs(): Option[Long] =
    val time = stackalloc[timespec]()
    Option.when(clock_gettime(CLOCK_PROCESS_CPUTIME_ID, time) == 0)(
      time.tv_sec.toLong * NanosPerSecond + time.tv_nsec.toLong
    )

  override def collectGarbage(): Unit = System.gc()

  override def liveBytes(): Option[Long] = None

  override def allocatedBytes(): Option[Long] = None
