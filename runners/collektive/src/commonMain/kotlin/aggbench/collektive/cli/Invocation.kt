package aggbench.collektive.cli

import aggbench.collektive.alignment.Profile
import aggbench.collektive.modes.Mode
import aggbench.collektive.modes.RoundPlan
import aggbench.collektive.workload.Workload

/** A validated command line. */
data class Invocation(
    val topologyPath: String,
    val workload: Workload,
    val plan: RoundPlan,
    val mode: Mode,
    val profile: Profile,
)
