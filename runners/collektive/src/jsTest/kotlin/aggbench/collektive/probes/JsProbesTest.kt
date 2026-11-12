package aggbench.collektive.probes

import kotlin.test.Test
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class JsProbesTest {
    @Test
    fun cannotCountAllocatedBytes() = assertNull(platformProbes.allocatedBytes())

    @Test
    fun readsLiveBytesAfterACollection() {
        platformProbes.collectGarbage()
        assertTrue(assertNotNull(platformProbes.liveBytes()) > 0)
    }
}
