"""Static weighted graph shared by every runner (see ``spec/schemas/topology.schema.json``)."""

import json
from dataclasses import dataclass


@dataclass(frozen=True)
class Topology:
    """Undirected graph whose devices are the node indices ``0 .. nodes - 1``."""

    neighbors: tuple[tuple[int, ...], ...]
    weights: tuple[tuple[float, ...], ...]
    sources: frozenset[int]
    targets: frozenset[int]

    @property
    def nodes(self) -> int:
        return len(self.neighbors)


def load_topology(path: str) -> Topology:
    """Read the topology file at ``path``."""
    with open(path) as file:  # noqa: PTH123 (MicroPython has no pathlib)
        document = json.load(file)
    return Topology(
        neighbors=tuple(tuple(row) for row in document["neighbors"]),
        weights=tuple(tuple(row) for row in document["weights"]),
        sources=frozenset(document["sources"]),
        targets=frozenset(document["targets"]),
    )
