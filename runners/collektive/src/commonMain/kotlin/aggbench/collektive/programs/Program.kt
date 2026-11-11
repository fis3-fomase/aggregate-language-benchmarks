package aggbench.collektive.programs

import aggbench.collektive.sensors.Sensors
import aggbench.collektive.workload.Benchmark
import aggbench.collektive.workload.Workload
import it.unibo.collektive.aggregate.api.Aggregate

/** Aggregate program run by every device in every round. */
typealias Program = Aggregate<Int>.(Sensors) -> Double

/** The aggregate program implementing this workload. */
fun Workload.program(): Program =
    when (benchmark) {
        Benchmark.NOOP -> { _ -> 0.0 }
        Benchmark.STATE_COUNTER -> { _ -> stateCounter() }
        Benchmark.NBR_MIN -> { _ -> nbrMin() }
        Benchmark.GRADIENT -> { sensors -> gradient(sensors) }
        Benchmark.CHANNEL -> { sensors -> channel(sensors) }
        Benchmark.CALL_DEPTH -> { _ -> callDepth(params.depth) }
        Benchmark.COMM_WIDTH -> { _ -> commWidth(params.width) }
        Benchmark.DOMAIN_BRANCH -> { _ -> domainBranch(params.branches) }
        Benchmark.VECTOR_PAYLOAD -> { sensors -> vectorPayload(sensors.payload) }
    }
