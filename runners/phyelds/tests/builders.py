"""Experiments on the conformance topologies."""

from pathlib import Path
from typing import Any

from aggbench_phyelds.experiment import Experiment, Rounds
from aggbench_phyelds.params import params_from_json
from aggbench_phyelds.topology import load_topology
from tests.spec import TOPOLOGY_16

ROUNDS = Rounds(warmup=2, measure=3, repetitions=2)


def experiment(
    benchmark: str,
    *,
    topology: Path = TOPOLOGY_16,
    params: dict[str, Any] | None = None,
    rounds: Rounds = ROUNDS,
) -> Experiment:
    return Experiment(
        benchmark=benchmark,
        topology=load_topology(str(topology)),
        params=params_from_json(params or {}),
        rounds=rounds,
    )
