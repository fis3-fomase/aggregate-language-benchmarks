"""``comm`` mode: the messages of the last of ``W`` rounds, node by node."""

from typing import Any

from phyelds.data.codec import encode

from aggbench_phyelds.experiment import Experiment
from aggbench_phyelds.probes import Probes

WIRE_FORMAT = "phyelds-binary-compact"
"""The binary codec of Phyelds on compact (hashed) alignment paths."""


class SegmentPaths:
    """
    Alignment path encoding (see ``MutableEngine``) with readable ``name@counter`` segments,
    keyed by their tuple: the length of a key is the depth of its path.
    """

    def segment(self, _parent: str | None, name: object, counter: int) -> str:
        return f"{name}@{counter}"

    def key(self, path: list[str]) -> tuple[str, ...]:
        return tuple(path)


def run(experiment: Experiment, _probes: Probes) -> dict[str, Any]:
    """
    Sizes come from a network on production paths, structure from one on readable paths. A
    Phyelds device broadcasts a single message: every neighbor gets the same bytes.
    """
    wire = experiment.network()
    readable = experiment.network(SegmentPaths())
    wire.steps(experiment.rounds.warmup)
    readable.steps(experiment.rounds.warmup)
    nodes = [
        _describe(wire.outbox(device), readable.outbox(device), len(neighbors))
        for device, neighbors in enumerate(experiment.topology.neighbors)
    ]
    return {"mode": "comm", "wire_format": WIRE_FORMAT, "nodes": nodes}


def _describe(message: dict[Any, Any], paths: dict[Any, Any], neighbors: int) -> dict[str, Any]:
    size = len(encode(message, binary=True))
    return {
        "entries": len(paths),
        "max_depth": max((len(path) for path in paths), default=0),
        "bytes_to": [size] * neighbors,
        "broadcastable": True,
    }
