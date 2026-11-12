package aggbench.collektive.probes

import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

class JvmProbesTest {
    @Test
    fun countsAllocatedBytes() {
        val start = assertNotNull(platformProbes.allocatedBytes())
        busyWork()
        assertTrue(assertNotNull(platformProbes.allocatedBytes()) > start)
    }

    @Test
    fun readsLiveBytesAfterACollection() {
        platformProbes.collectGarbage()
        assertTrue(assertNotNull(platformProbes.liveBytes()) > 0)
    }
}
