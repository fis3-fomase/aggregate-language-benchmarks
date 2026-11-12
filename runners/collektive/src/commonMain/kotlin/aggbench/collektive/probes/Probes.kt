package aggbench.collektive.probes

/** Platform measurement probes; a `null` reading means the platform cannot measure it exactly. */
interface Probes {
    /** Monotonic clock, in nanoseconds. */
    fun wallNanos(): Long

    /** CPU time (user + system) consumed by the calling thread, in nanoseconds. */
    fun cpuNanos(): Long?

    /** Runs a full garbage collection, if the platform has a collector. */
    fun collectGarbage()

    /** Bytes currently allocated on the heap. */
    fun liveBytes(): Long?

    /** Bytes allocated since the process started. */
    fun allocatedBytes(): Long?

    /** Peak resident set of the process in KiB: read the same way on every platform. */
    fun peakRssKib(): Long? = readPeakRssKib()
}
