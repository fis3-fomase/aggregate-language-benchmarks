package aggbench.scafi3

import java.lang.management.ManagementFactory

import com.sun.management.ThreadMXBean

/** HotSpot probes, read from the platform management beans. */
object PlatformProbes extends Probes:
  private val threads = ManagementFactory.getThreadMXBean

  private val allocations = threads match
    case bean: ThreadMXBean if bean.isThreadAllocatedMemoryEnabled => Some(bean)
    case _                                                         => None

  private val memory = ManagementFactory.getMemoryMXBean

  override def wallNs(): Long = System.nanoTime()

  /** The rounds run on the current thread; process time would also count JIT and GC threads. */
  override def cpuNs(): Option[Long] =
    Option.when(threads.isThreadCpuTimeEnabled)(threads.getCurrentThreadCpuTime).filter(_ >= 0)

  override def collectGarbage(): Unit = System.gc()

  override def liveBytes(): Option[Long] = Some(memory.getHeapMemoryUsage.getUsed)

  /** The runner is single-threaded: the current thread allocates everything. */
  override def allocatedBytes(): Option[Long] = allocations.map(_.getCurrentThreadAllocatedBytes)
