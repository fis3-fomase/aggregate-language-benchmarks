package aggbench.scafi2.platform

import java.lang.management.ManagementFactory

import com.sun.management.{OperatingSystemMXBean, ThreadMXBean}

/** HotSpot probes: allocation is counted for the calling thread, which runs every round. */
object PlatformProbes extends Probes {
  private val memory = ManagementFactory.getMemoryMXBean

  private val operatingSystem = ManagementFactory.getOperatingSystemMXBean match {
    case bean: OperatingSystemMXBean => Some(bean)
    case _ => None
  }

  private val threads = ManagementFactory.getThreadMXBean match {
    case bean: ThreadMXBean
        if bean.isThreadAllocatedMemorySupported && bean.isThreadAllocatedMemoryEnabled =>
      Some(bean)
    case _ => None
  }

  override def wallNanos(): Long = System.nanoTime()

  override def cpuNanos(): Option[Long] =
    operatingSystem.map(_.getProcessCpuTime).filter(_ >= 0)

  override def collectGarbage(): Unit = System.gc()

  override def liveBytes(): Option[Long] = Some(memory.getHeapMemoryUsage.getUsed)

  override def allocatedBytes(): Option[Long] =
    threads.map(_.getCurrentThreadAllocatedBytes).filter(_ >= 0)
}
