package aggbench.scafi2.cli

import aggbench.scafi2.modes.Mode
import aggbench.scafi2.workload.{Benchmark, Params}
import mainargs.{arg, main}

@main
final case class RunConfig(
    @arg(name = "topology", doc = "Path of the topology JSON file")
    topology: String,
    @arg(name = "benchmark", doc = "Workload to run")
    benchmark: Benchmark,
    @arg(name = "params", doc = "JSON object with the workload parameters")
    params: Params = Params.Defaults,
    @arg(name = "warmup-rounds", doc = "Rounds executed before measuring (>= 0)")
    warmupRounds: Int,
    @arg(name = "measure-rounds", doc = "Rounds per measured sample (>= 1)")
    measureRounds: Int,
    @arg(name = "repetitions", doc = "Number of timing samples (>= 1)")
    repetitions: Int,
    @arg(name = "mode", doc = "Measurement protocol: verify, timing, memory or comm")
    mode: Mode
)
