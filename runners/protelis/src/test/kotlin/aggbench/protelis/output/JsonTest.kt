package aggbench.protelis.output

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
            """{"mode":"memory","retained_bytes":-12,"allocated_bytes":null,"peak_rss_kib":4096}""",
            MemoryOutput(retainedBytes = -12, allocatedBytes = null, peakRssKib = 4_096).toJson(),
        )

    @Test
    fun encodesCommOutput() =
        assertEquals(
            """{"mode":"comm","wire_format":"protelis-java-serialization","nodes":""" +
                """[{"entries":3,"max_depth":2,"bytes_to":[57,57],"broadcastable":true}]}""",
            CommOutput("protelis-java-serialization", listOf(NodeTraffic(3, 2, listOf(57, 57), broadcastable = true))).toJson(),
        )
}
