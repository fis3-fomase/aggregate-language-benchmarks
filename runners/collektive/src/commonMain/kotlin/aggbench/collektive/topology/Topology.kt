package aggbench.collektive.topology

import aggbench.collektive.io.readTextFile
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/** Static weighted graph the devices run on: device identifiers are the node indices. */
@Serializable
data class Topology(
    val nodes: Int,
    val sources: Set<Int>,
    val targets: Set<Int>,
    val neighbors: List<List<Int>>,
    val weights: List<List<Double>>,
) {
    /** All device identifiers, in ascending order. */
    val devices: IntRange get() = 0 until nodes

    companion object {
        private val json = Json { ignoreUnknownKeys = true }

        /** Loads the topology file at [path]. */
        fun load(path: String): Topology = json.decodeFromString(readTextFile(path))
    }
}
