package aggbench.protelis.probes

import java.nio.file.Files
import java.nio.file.Path

private const val STATUS_FILE = "/proc/self/status"
private const val PEAK_RSS_FIELD = "VmHWM:"

/** The `VmHWM` value (KiB) of a `/proc/<pid>/status` text, if present. */
fun parsePeakRssKib(status: String): Long? =
    status
        .lineSequence()
        .firstOrNull { it.startsWith(PEAK_RSS_FIELD) }
        ?.removePrefix(PEAK_RSS_FIELD)
        ?.trim()
        ?.takeWhile(Char::isDigit)
        ?.toLongOrNull()

/** Peak resident set of this process in KiB, or `null` where `/proc` cannot be read. */
fun readPeakRssKib(): Long? = runCatching { Files.readString(Path.of(STATUS_FILE)) }.getOrNull()?.let(::parsePeakRssKib)
