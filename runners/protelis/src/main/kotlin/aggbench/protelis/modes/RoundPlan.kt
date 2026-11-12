package aggbench.protelis.modes

/** Round counts of a runner invocation. */
data class RoundPlan(
    val warmupRounds: Int,
    val measureRounds: Int,
    val repetitions: Int,
) {
    init {
        require(warmupRounds >= 0) { "warmupRounds must be >= 0" }
        require(measureRounds >= 1) { "measureRounds must be >= 1" }
        require(repetitions >= 1) { "repetitions must be >= 1" }
    }
}
