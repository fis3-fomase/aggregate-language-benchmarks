package aggbench.protelis.modes

/** Difference between this reading and [start], or `null` if either is unavailable. */
internal fun Long?.since(start: Long?): Long? = if (this != null && start != null) this - start else null
