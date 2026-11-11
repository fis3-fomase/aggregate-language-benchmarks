package aggbench.collektive.modes

/** How many rounds and samples a mode runs, as requested on the command line. */
data class RoundPlan(
    val warmupRounds: Int,
    val measureRounds: Int,
    val repetitions: Int,
)
