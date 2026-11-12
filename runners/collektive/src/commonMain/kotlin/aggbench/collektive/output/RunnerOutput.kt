package aggbench.collektive.output

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

/** The single JSON object a run prints on stdout, tagged by mode. */
@Serializable
sealed interface RunnerOutput

/** Per-device results of the last round; non-finite results are `null`. */
@Serializable
@SerialName("verify")
data class VerifyOutput(
    val results: List<Double?>,
) : RunnerOutput

/** Wall-clock length of the very first round and of each measured window, plus the checksum of every round. */
@Serializable
@SerialName("timing")
data class TimingOutput(
    @SerialName("cold_round_ns") val coldRoundNanos: Long,
    val samples: List<TimingSample>,
    val checksum: Double,
) : RunnerOutput

/** Wall-clock and process CPU time of one measured window, in nanoseconds. */
@Serializable
data class TimingSample(
    @SerialName("wall_ns") val wallNanos: Long,
    @SerialName("cpu_ns") val cpuNanos: Long?,
)

/** Live heap bytes retained by the warmed-up network and bytes allocated by the measured rounds. */
@Serializable
@SerialName("memory")
data class MemoryOutput(
    @SerialName("retained_bytes") val retainedBytes: Long?,
    @SerialName("allocated_bytes") val allocatedBytes: Long?,
    @SerialName("peak_rss_kib") val peakRssKib: Long?,
) : RunnerOutput

/** Messages of the last round, one entry per device, serialized in the [wireFormat]. */
@Serializable
@SerialName("comm")
data class CommOutput(
    @SerialName("wire_format") val wireFormat: String,
    val nodes: List<NodeTraffic>,
) : RunnerOutput

/** Messages one device sent: structure of the first one, and size of the one sent to each neighbor. */
@Serializable
data class NodeTraffic(
    val entries: Int,
    @SerialName("max_depth") val maxDepth: Int?,
    @SerialName("bytes_to") val bytesTo: List<Int>,
    val broadcastable: Boolean,
)
