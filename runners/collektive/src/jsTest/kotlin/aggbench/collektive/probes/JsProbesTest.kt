package aggbench.collektive.probes

import kotlin.test.Test
import kotlin.test.assertNull

class JsProbesTest {
    @Test
    fun cannotCountAllocatedBytes() = assertNull(platformProbes.allocatedBytes())
}
