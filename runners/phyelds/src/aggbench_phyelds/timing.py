"""``timing`` mode: wall and CPU time of the cold round and of ``M`` windows of ``R`` rounds."""

from typing import Any

from aggbench_phyelds.experiment import Experiment
from aggbench_phyelds.network import Network
from aggbench_phyelds.probes import Measured, Probes

PRIMING_ROUNDS = 2
"""Rounds run after each reset and before the window, so that every inbox is filled."""


def run(experiment: Experiment, probes: Probes) -> dict[str, Any]:
    rounds = experiment.rounds
    network = experiment.network()
    cold = probes.measure(network.step)
    checksum = cold.value + network.steps(rounds.warmup - 1)
    samples = []
    for _ in range(rounds.repetitions):
        window = _window(network, rounds.measure, probes)
        checksum += window.value
        samples.append({"wall_ns": window.wall_ns, "cpu_ns": window.cpu_ns})
    return {
        "mode": "timing",
        "cold_round_ns": cold.wall_ns,
        "samples": samples,
        "checksum": checksum,
    }


def _window(network: Network, measured_rounds: int, probes: Probes) -> Measured:
    """``measured_rounds`` timed rounds of a fresh, primed network."""
    network.reset()
    network.steps(PRIMING_ROUNDS)
    probes.collect_garbage()
    return probes.measure(lambda: network.steps(measured_rounds))
