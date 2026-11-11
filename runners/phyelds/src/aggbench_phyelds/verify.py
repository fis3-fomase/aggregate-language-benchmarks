"""``verify`` mode: the per-node results after ``R`` rounds of a fresh network."""

from typing import Any

from aggbench_phyelds.experiment import Experiment
from aggbench_phyelds.output import finite_or_null
from aggbench_phyelds.probes import Probes


def run(experiment: Experiment, _probes: Probes) -> dict[str, Any]:
    network = experiment.network()
    for _ in range(experiment.rounds.measure):
        network.step()
    return {"mode": "verify", "results": [finite_or_null(result) for result in network.results]}
