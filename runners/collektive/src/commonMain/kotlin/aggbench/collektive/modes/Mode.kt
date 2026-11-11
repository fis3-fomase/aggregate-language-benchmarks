package aggbench.collektive.modes

/** Measurement protocols. */
enum class Mode {
    VERIFY,
    TIMING,
    MEMORY,
    COMM,
    ;

    /** Identifier used on the command line. */
    val id: String get() = name.lowercase()
}
