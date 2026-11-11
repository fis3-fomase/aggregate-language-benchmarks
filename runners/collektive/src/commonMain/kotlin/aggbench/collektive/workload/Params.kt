package aggbench.collektive.workload

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

private const val MINIMUM_VALUE = 1

/** Structural parameters of the parametric workloads, each at least 1. */
@Serializable
data class Params(
    val depth: Int = 8,
    val width: Int = 4,
    val branches: Int = 4,
    @SerialName("payload_len") val payloadLength: Int = 1,
) {
    private fun clamped(): Params =
        Params(
            depth = depth.coerceAtLeast(MINIMUM_VALUE),
            width = width.coerceAtLeast(MINIMUM_VALUE),
            branches = branches.coerceAtLeast(MINIMUM_VALUE),
            payloadLength = payloadLength.coerceAtLeast(MINIMUM_VALUE),
        )

    companion object {
        private val json = Json

        /**
         * Parses a JSON object of parameters, clamping values lower than 1.
         *
         * @throws IllegalArgumentException if the text is not a JSON object of known integer parameters.
         */
        fun parse(text: String): Params = json.decodeFromString(serializer(), text).clamped()
    }
}
