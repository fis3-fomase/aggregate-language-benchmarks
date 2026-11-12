package aggbench.collektive.probes

import java.lang.management.ManagementFactory
import com.sun.management.ThreadMXBean as HotSpotThreads

private const val UNSUPPORTED = -1L

actual val platformProbes: Probes = JvmProbes

/** HotSpot probes, reading the thread that runs the network. */
private object JvmProbes : Probes {
    private val threads = ManagementFactory.getThreadMXBean()
    private val memory = ManagementFactory.getMemoryMXBean()

    override fun wallNanos(): Long = System.nanoTime()

    override fun cpuNanos(): Long? = threads.currentThreadCpuTime.takeUnless { it == UNSUPPORTED }

    override fun collectGarbage() = System.gc()

    override fun liveBytes(): Long? = memory.heapMemoryUsage.used

    override fun allocatedBytes(): Long? = (threads as? HotSpotThreads)?.currentThreadAllocatedBytes?.takeUnless { it == UNSUPPORTED }
}
