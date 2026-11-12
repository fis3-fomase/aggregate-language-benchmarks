package aggbench.collektive.probes

import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** Allocates and touches enough memory to move every probe. */
internal fun busyWork(): Long = (1..100_000).map { it.toLong() * it }.sum()

class PlatformProbesTest {
    @Test
    fun wallClockIsMonotonic() {
        val start = platformProbes.wallNanos()
        busyWork()
        assertTrue(platformProbes.wallNanos() > start)
    }

    @Test
    fun cpuTimeGrowsWithWork() {
        val start = assertNotNull(platformProbes.cpuNanos())
        busyWork()
        assertTrue(assertNotNull(platformProbes.cpuNanos()) > start)
    }

    @Test
    fun liveBytesAreReadableAfterACollection() {
        platformProbes.collectGarbage()
        assertTrue(assertNotNull(platformProbes.liveBytes()) > 0)
    }
}
