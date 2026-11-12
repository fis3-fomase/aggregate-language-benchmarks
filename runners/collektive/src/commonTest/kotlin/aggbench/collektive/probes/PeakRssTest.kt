package aggbench.collektive.probes

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class PeakRssTest {
    private val status = "Name:\tjava\nVmPeak:\t  30000 kB\nVmHWM:\t   12345 kB\nVmRSS:\t 1 kB\n"

    @Test
    fun peakResidentSetIsTheVmHwmLineOfAStatusFile() = assertEquals(12_345L, parsePeakRssKib(status))

    @Test
    fun peakResidentSetIsUnknownWithoutAVmHwmLine() = assertNull(parsePeakRssKib("Name:\tjava\n"))

    @Test
    fun peakResidentSetOfThisProcessIsReadFromProc() {
        val peak = readPeakRssKib()
        assertTrue(peak != null && peak > 0, "peak resident set: $peak")
    }
}
