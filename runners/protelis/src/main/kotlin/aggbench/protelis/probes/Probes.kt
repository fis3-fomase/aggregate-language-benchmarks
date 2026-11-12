package aggbench.protelis.probes

/** Clocks and memory counters provided by the host runtime. Unavailable readings are `null`. */
interface Probes {
    /** Monotonic wall-clock timestamp in nanoseconds. */
    fun wallNanos(): Long

    /** CPU time (user + system) of the benchmark thread in nanoseconds, or `null` if unavailable. */
    fun cpuNanos(): Long?

    /** Triggers a full garbage collection. */
    fun collectGarbage()

    /** Bytes currently live on the managed heap, or `null` if not measurable. */
    fun liveBytes(): Long?

    /** Cumulative bytes allocated since the process started, or `null` if not measurable. */
    fun allocatedBytes(): Long?

    /** Peak resident set (`VmHWM`) of this process in KiB, or `null` where `/proc` is unavailable. */
    fun peakRssKib(): Long? = readPeakRssKib()
}
