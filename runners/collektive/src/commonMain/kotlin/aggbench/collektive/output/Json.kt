package aggbench.collektive.output

import kotlinx.serialization.json.Json

private val json = Json { classDiscriminator = "mode" }

/** Single-line JSON encoding of this output. */
fun RunnerOutput.toJson(): String = json.encodeToString(RunnerOutput.serializer(), this)
