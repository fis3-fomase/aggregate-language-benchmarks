"""Experiments and command lines on the conformance topologies."""

from pathlib import Path
from typing import Any

from aggbench_phyelds.experiment import Experiment, Rounds
from aggbench_phyelds.params import params_from_json
from aggbench_phyelds.profiles import COMPACT, Profile
from aggbench_phyelds.topology import load_topology
from tests.spec import TOPOLOGY_16

ROUNDS = Rounds(warmup=2, measure=3, repetitions=2)


def experiment(
    benchmark: str,
    *,
    topology: Path = TOPOLOGY_16,
    params: dict[str, Any] | None = None,
    rounds: Rounds = ROUNDS,
    profile: Profile = COMPACT,
) -> Experiment:
    return Experiment(
        benchmark=benchmark,
        topology=load_topology(str(topology)),
        params=params_from_json(params or {}),
        rounds=rounds,
        profile=profile,
    )


def command_line(
    mode: str,
    benchmark: str = "gradient",
    *,
    topology: Path = TOPOLOGY_16,
    params: str = "{}",
    rounds: Rounds = ROUNDS,
) -> list[str]:
    return [
        *("--topology", str(topology)),
        *("--benchmark", benchmark),
        *("--params", params),
        *("--warmup-rounds", str(rounds.warmup)),
        *("--measure-rounds", str(rounds.measure)),
        *("--repetitions", str(rounds.repetitions)),
        *("--mode", mode),
    ]
