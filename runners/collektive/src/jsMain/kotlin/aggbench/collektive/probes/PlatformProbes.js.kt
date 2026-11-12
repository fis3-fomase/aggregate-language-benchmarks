package aggbench.collektive.probes

private const val NANOS_PER_MICRO = 1_000L

actual val platformProbes: Probes = NodeProbes

/** Node.js probes: garbage collection needs `node --expose-gc`; allocations cannot be counted. */
private object NodeProbes : Probes {
    override fun wallNanos(): Long {
        val nanoseconds = process.hrtime.bigint()
        return nanoseconds.toString().toLong()
    }

    override fun cpuNanos(): Long? = process.threadCpuUsage?.invoke()?.let { (it.user + it.system).toLong() * NANOS_PER_MICRO }

    override fun collectGarbage() {
        val collect = checkNotNull(globalThis.gc) { "garbage collection is not exposed: run node with --expose-gc" }
        collect()
    }

    override fun liveBytes(): Long? = process.memoryUsage().heapUsed.toLong()

    override fun allocatedBytes(): Long? = null
}

private external interface NodeProcess {
    val hrtime: HighResolutionTime

    /** Available since Node.js 23.9. */
    val threadCpuUsage: (() -> CpuUsage)?

    fun memoryUsage(): MemoryUsage
}

private external interface HighResolutionTime {
    fun bigint(): Any
}

private external interface CpuUsage {
    val user: Double
    val system: Double
}

private external interface MemoryUsage {
    val heapUsed: Double
}

private external interface GlobalScope {
    val gc: (() -> Unit)?
}

private external val process: NodeProcess

private external val globalThis: GlobalScope
