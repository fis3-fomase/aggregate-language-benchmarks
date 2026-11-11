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
