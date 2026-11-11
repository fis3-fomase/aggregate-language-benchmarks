package aggbench.collektive.output

import kotlin.test.Test
import kotlin.test.assertEquals

class JsonTest {
    @Test
    fun encodesVerifyOutputWithNullForNonFiniteResults() =
        assertEquals("""{"mode":"verify","results":[0.25,1.5,null]}""", VerifyOutput(listOf(0.25, 1.5, null)).toJson())

    @Test
    fun encodesTimingOutput() =
        assertEquals(
            """{"mode":"timing","cold_round_ns":81234,"samples":[{"wall_ns":1203345,"cpu_ns":null}],"checksum":4312.5}""",
            TimingOutput(81234, listOf(TimingSample(wallNanos = 1203345, cpuNanos = null)), 4312.5).toJson(),
        )

    @Test
    fun encodesMemoryOutput() =
        assertEquals(
            """{"mode":"memory","retained_bytes":-12,"allocated_bytes":null}""",
            MemoryOutput(retainedBytes = -12, allocatedBytes = null).toJson(),
        )
}
