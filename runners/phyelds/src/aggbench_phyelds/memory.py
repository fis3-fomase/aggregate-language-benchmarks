"""``memory`` mode: heap retained by a warm network, allocated by ``R`` rounds, peak RSS."""

from collections.abc import Iterable
from typing import Any

from aggbench_phyelds.experiment import Experiment
from aggbench_phyelds.probes import Probes


def run(experiment: Experiment, probes: Probes) -> dict[str, Any]:
    """
    Allocations are counted round by round and summed: a runtime that has to pause its
    collector to count them then needs room for a single round only.
    """
    rounds = experiment.rounds
    probes.start_heap_tracking()
    probes.collect_garbage()
    base = probes.live_bytes()
    network = experiment.network()
    network.steps(rounds.warmup)
    probes.collect_garbage()
    warm = probes.live_bytes()
    allocated = _total(probes.allocated_bytes(network.step) for _ in range(rounds.measure))
    retained = None if base is None or warm is None else warm - base
    return {
        "mode": "memory",
        "retained_bytes": retained,
        "allocated_bytes": allocated,
        "peak_rss_kib": probes.peak_rss_kib(),
    }


def _total(counts: Iterable[int | None]) -> int | None:
    """The sum of ``counts``, unknown if any of them is."""
    total = 0
    for count in counts:
        if count is None:
            return None
        total += count
    return total
