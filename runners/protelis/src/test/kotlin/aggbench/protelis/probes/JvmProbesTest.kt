package aggbench.protelis.probes

import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class JvmProbesTest {
    @Test
    fun wallClockAdvancesMonotonically() {
        val first = JvmProbes.wallNanos()
        val second = JvmProbes.wallNanos()
        assertTrue(second >= first)
    }

    @Test
    fun reportsThreadCpuTime() {
        val start = assertNotNull(JvmProbes.cpuNanos())
        busyWork()
        assertTrue(assertNotNull(JvmProbes.cpuNanos()) >= start)
    }

    @Test
    fun countsAllocatedBytes() {
        val start = assertNotNull(JvmProbes.allocatedBytes())
        busyWork()
        assertTrue(assertNotNull(JvmProbes.allocatedBytes()) > start)
    }

    @Test
    fun readsLiveBytesAfterACollection() {
        JvmProbes.collectGarbage()
        assertTrue(assertNotNull(JvmProbes.liveBytes()) > 0)
    }

    private fun busyWork(): Int = ByteArray(64 * 1024) { index -> index.toByte() }.sum()
}
