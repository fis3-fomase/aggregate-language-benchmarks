package aggbench.scafi3

import java.lang.management.ManagementFactory

import com.sun.management.{OperatingSystemMXBean, ThreadMXBean}

/** HotSpot probes, read from the platform management beans. */
object PlatformProbes extends Probes:
  private val operatingSystem = ManagementFactory.getOperatingSystemMXBean match
    case bean: OperatingSystemMXBean => Some(bean)
    case _                           => None

  private val threads = ManagementFactory.getThreadMXBean match
    case bean: ThreadMXBean if bean.isThreadAllocatedMemoryEnabled => Some(bean)
    case _                                                         => None

  private val memory = ManagementFactory.getMemoryMXBean

  override def wallNs(): Long = System.nanoTime()

  override def cpuNs(): Option[Long] = operatingSystem.map(_.getProcessCpuTime).filter(_ >= 0)

  override def collectGarbage(): Unit = System.gc()

  override def liveBytes(): Option[Long] = Some(memory.getHeapMemoryUsage.getUsed)

  /** The runner is single-threaded: the current thread allocates everything. */
  override def allocatedBytes(): Option[Long] = threads.map(_.getCurrentThreadAllocatedBytes)
