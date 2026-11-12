package aggbench.scafi2.platform

import java.lang.management.ManagementFactory

import com.sun.management.ThreadMXBean

/** HotSpot probes: CPU time and allocation are counted for the thread running every round. */
object PlatformProbes extends Probes {
  private val memory = ManagementFactory.getMemoryMXBean

  private val threadCpu = Some(ManagementFactory.getThreadMXBean)
    .filter(bean => bean.isCurrentThreadCpuTimeSupported && bean.isThreadCpuTimeEnabled)

  private val threads = ManagementFactory.getThreadMXBean match {
    case bean: ThreadMXBean
        if bean.isThreadAllocatedMemorySupported && bean.isThreadAllocatedMemoryEnabled =>
      Some(bean)
    case _ => None
  }

  override def wallNanos(): Long = System.nanoTime()

  override def cpuNanos(): Option[Long] =
    threadCpu.map(_.getCurrentThreadCpuTime).filter(_ >= 0)

  override def collectGarbage(): Unit = System.gc()

  override def liveBytes(): Option[Long] = Some(memory.getHeapMemoryUsage.getUsed)

  override def allocatedBytes(): Option[Long] =
    threads.map(_.getCurrentThreadAllocatedBytes).filter(_ >= 0)
}
