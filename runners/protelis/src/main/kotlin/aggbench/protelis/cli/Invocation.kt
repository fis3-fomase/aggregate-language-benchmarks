package aggbench.protelis.cli

import aggbench.protelis.modes.Mode
import aggbench.protelis.modes.RoundPlan
import aggbench.protelis.workload.Workload

/** A validated command line. */
data class Invocation(
    val topologyPath: String,
    val workload: Workload,
    val plan: RoundPlan,
    val mode: Mode,
)
