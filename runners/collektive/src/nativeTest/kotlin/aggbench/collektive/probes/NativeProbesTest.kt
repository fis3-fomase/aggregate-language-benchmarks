package aggbench.collektive.probes

import kotlin.test.Test
import kotlin.test.assertNull

class NativeProbesTest {
    @Test
    fun cannotCountAllocatedBytes() = assertNull(platformProbes.allocatedBytes())

    @Test
    fun cannotReadExactLiveBytes() {
        platformProbes.collectGarbage()
        assertNull(platformProbes.liveBytes())
    }
}
