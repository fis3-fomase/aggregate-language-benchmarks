package aggbench.protelis.modes

/** Measurement protocols of the runner contract. */
enum class Mode {
    VERIFY,
    TIMING,
    MEMORY,
    COMM,
    ;

    val id: String get() = name.lowercase()
}
