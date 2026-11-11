package aggbench.collektive.modes

/** Difference between this reading and an earlier [start] reading, `null` if either is unavailable. */
internal fun Long?.since(start: Long?): Long? = if (this == null || start == null) null else this - start
