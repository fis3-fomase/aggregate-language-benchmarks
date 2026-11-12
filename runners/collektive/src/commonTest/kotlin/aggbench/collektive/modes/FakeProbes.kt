package aggbench.collektive.modes

import aggbench.collektive.probes.Probes

/** Deterministic probes: each clock read advances the clock by [tick], and every call is recorded. */
class FakeProbes(
    private val tick: Long = 10,
    private val cpuAvailable: Boolean = true,
    private val liveBytesReadings: List<Long?> = emptyList(),
    private val allocatedBytesReadings: List<Long?> = emptyList(),
    private val peakRss: Long? = null,
) : Probes {
    private var clock = 0L
    private var liveBytesRead = 0
    private var allocatedBytesRead = 0

    /** Names of the probes called so far, in order. */
    val calls = mutableListOf<String>()

    override fun wallNanos(): Long = advance("wall")

    override fun cpuNanos(): Long? = if (cpuAvailable) advance("cpu") else null

    override fun collectGarbage() {
        calls += "gc"
    }

    override fun liveBytes(): Long? {
        calls += "live"
        return liveBytesReadings[liveBytesRead++]
    }

    override fun allocatedBytes(): Long? {
        calls += "allocated"
        return allocatedBytesReadings[allocatedBytesRead++]
    }

    override fun peakRssKib(): Long? {
        calls += "peak"
        return peakRss
    }

    private fun advance(name: String): Long {
        calls += name
        clock += tick
        return clock
    }
}
