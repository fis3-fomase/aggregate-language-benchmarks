package aggbench.scafi2.modes

import aggbench.scafi2.platform.Probes

/** Deterministic probes: every reading advances its counter by a fixed step. */
final class FakeProbes(
    wallStep: Long = 1000L,
    cpuStep: Option[Long] = Some(500L),
    liveReadings: Seq[Option[Long]] = Seq.empty,
    allocatedStep: Option[Long] = None,
    peakRss: Option[Long] = None
) extends Probes {
  private var wall = 0L
  private var cpu = 0L
  private var allocated = 0L
  private var remainingLiveReadings = liveReadings
  var collections: Int = 0

  override def wallNanos(): Long = {
    wall += wallStep
    wall
  }

  override def cpuNanos(): Option[Long] = cpuStep.map { step =>
    cpu += step
    cpu
  }

  override def collectGarbage(): Unit = collections += 1

  override def liveBytes(): Option[Long] = {
    val reading = remainingLiveReadings.head
    remainingLiveReadings = remainingLiveReadings.tail
    reading
  }

  override def allocatedBytes(): Option[Long] = allocatedStep.map { step =>
    allocated += step
    allocated
  }

  override def peakRssKib(): Option[Long] = peakRss
}
