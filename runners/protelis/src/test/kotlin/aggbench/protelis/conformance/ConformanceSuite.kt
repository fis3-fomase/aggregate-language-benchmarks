package aggbench.protelis.conformance

import aggbench.protelis.SPEC_DIRECTORY
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import java.nio.file.Files
import java.nio.file.Path
import kotlin.math.abs
import kotlin.math.max

private const val CONFORMANCE_DIRECTORY = "$SPEC_DIRECTORY/conformance"

@Serializable
data class ConformanceSuite(
    val tolerance: Tolerance,
    val cases: List<ConformanceCase>,
) {
    companion object {
        private val json = Json { ignoreUnknownKeys = true }

        fun load(): ConformanceSuite = json.decodeFromString(Files.readString(Path.of("$CONFORMANCE_DIRECTORY/cases.json")))
    }
}

@Serializable
data class Tolerance(
    val relative: Double,
    val absolute: Double,
) {
    fun accepts(
        expected: Double?,
        actual: Double?,
    ): Boolean =
        when {
            expected == null || actual == null -> expected == actual
            else -> abs(expected - actual) <= max(absolute, relative * max(abs(expected), abs(actual)))
        }
}

@Serializable
data class ConformanceCase(
    val id: String,
    val topology: String,
    val benchmark: String,
    val params: JsonObject,
    val rounds: Int,
    val expected: List<Double?>,
) {
    val topologyPath: String get() = "$CONFORMANCE_DIRECTORY/$topology"
}
