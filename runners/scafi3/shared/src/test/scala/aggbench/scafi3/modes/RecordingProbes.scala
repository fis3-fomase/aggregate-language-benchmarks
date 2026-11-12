package aggbench.scafi3.modes

import scala.collection.mutable

import aggbench.scafi3.Probes

/** Deterministic probes that record the order in which they are read. */
final class RecordingProbes(
    live: Iterator[Long] = Iterator.empty,
    allocated: Iterator[Long] = Iterator.empty,
    measuresCpu: Boolean = true,
    peakRss: Option[Long] = None,
) extends Probes:
  private val Tick = 10L
  private var clock = 0L
  val events: mutable.Buffer[String] = mutable.Buffer.empty

  override def wallNs(): Long =
    events += "wall"
    clock += Tick
    clock

  override def cpuNs(): Option[Long] =
    events += "cpu"
    Option.when(measuresCpu)(clock)

  override def collectGarbage(): Unit = events += "gc"

  override def liveBytes(): Option[Long] =
    events += "live"
    live.nextOption()

  override def allocatedBytes(): Option[Long] =
    events += "allocated"
    allocated.nextOption()

  override def peakRssKib(): Option[Long] =
    events += "peak"
    peakRss
