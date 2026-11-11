package aggbench.collektive.io

import kotlinx.io.buffered
import kotlinx.io.files.Path
import kotlinx.io.files.SystemFileSystem
import kotlinx.io.readString

/** Reads the whole UTF-8 file at [path]. */
fun readTextFile(path: String): String = SystemFileSystem.source(Path(path)).buffered().use { it.readString() }
