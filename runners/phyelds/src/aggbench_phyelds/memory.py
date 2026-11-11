"""``memory`` mode: heap bytes retained by a warm network, and allocated by ``R`` rounds."""

from typing import Any

from aggbench_phyelds.experiment import Experiment
from aggbench_phyelds.probes import Probes


def run(experiment: Experiment, probes: Probes) -> dict[str, Any]:
    rounds = experiment.rounds
    probes.start_heap_tracking()
    probes.collect_garbage()
    base = probes.live_bytes()
    network = experiment.network()
    network.steps(rounds.warmup)
    probes.collect_garbage()
    warm = probes.live_bytes()
    allocated = probes.allocated_bytes(lambda: network.steps(rounds.measure))
    retained = None if base is None or warm is None else warm - base
    return {"mode": "memory", "retained_bytes": retained, "allocated_bytes": allocated}
