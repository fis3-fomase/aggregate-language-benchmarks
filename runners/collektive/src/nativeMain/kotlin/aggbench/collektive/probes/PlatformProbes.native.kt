@file:OptIn(ExperimentalForeignApi::class, NativeRuntimeApi::class)

package aggbench.collektive.probes

import kotlinx.cinterop.ExperimentalForeignApi
import kotlinx.cinterop.alloc
import kotlinx.cinterop.memScoped
import kotlinx.cinterop.ptr
import platform.posix.CLOCK_MONOTONIC
import platform.posix.CLOCK_THREAD_CPUTIME_ID
import platform.posix.clock_gettime
import platform.posix.timespec
import kotlin.native.runtime.GC
import kotlin.native.runtime.NativeRuntimeApi

private const val NANOS_PER_SECOND = 1_000_000_000L

actual val platformProbes: Probes = NativeProbes

/**
 * POSIX clocks and the Kotlin/Native collector. Neither live nor allocated bytes are exact:
 * the collector reports heap usage rounded to allocator pages.
 */
private object NativeProbes : Probes {
    override fun wallNanos(): Long = clockNanos(CLOCK_MONOTONIC)

    override fun cpuNanos(): Long? = clockNanos(CLOCK_THREAD_CPUTIME_ID)

    override fun collectGarbage() = GC.collect()

    override fun liveBytes(): Long? = null

    override fun allocatedBytes(): Long? = null
}

private fun clockNanos(clock: Int): Long =
    memScoped {
        val time = alloc<timespec>()
        check(clock_gettime(clock, time.ptr) == 0) { "clock $clock is unavailable" }
        time.tv_sec * NANOS_PER_SECOND + time.tv_nsec
    }
