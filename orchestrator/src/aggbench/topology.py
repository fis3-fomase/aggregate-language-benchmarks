"""Deterministic static topologies shared by every benchmark target.

Topologies are generated once by the orchestrator, written as JSON and handed to the
runners, so every language executes on byte-identical graphs.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

SCHEMA_VERSION = 1

Adjacency = list[set[int]]


class TopologyKind(StrEnum):
    K_REGULAR = "k_regular"
    TORUS_GRID = "torus_grid"
    LINE = "line"


@dataclass(frozen=True)
class Topology:
    """Undirected weighted graph with designated source and target nodes."""

    kind: TopologyKind
    nominal_degree: int
    seed: int
    neighbors: tuple[tuple[int, ...], ...]
    weights: tuple[tuple[float, ...], ...]
    sources: tuple[int, ...]
    targets: tuple[int, ...]

    @property
    def nodes(self) -> int:
        return len(self.neighbors)

    @property
    def id(self) -> str:
        prefix = {
            TopologyKind.K_REGULAR: f"kreg_n{self.nodes}_k{self.nominal_degree}",
            TopologyKind.TORUS_GRID: f"torus_n{self.nodes}_k{self.nominal_degree}",
            TopologyKind.LINE: f"line_n{self.nodes}",
        }[self.kind]
        return f"{prefix}_s{self.seed}"

    @property
    def directed_edges(self) -> int:
        return sum(len(neighbors) for neighbors in self.neighbors)

    @property
    def mean_degree(self) -> float:
        return self.directed_edges / self.nodes

    def to_json(self) -> dict[str, Any]:
        return {
            "schema_version": SCHEMA_VERSION,
            "topology_id": self.id,
            "kind": self.kind.value,
            "nodes": self.nodes,
            "degree": self.nominal_degree,
            "seed": self.seed,
            "sources": list(self.sources),
            "targets": list(self.targets),
            "neighbors": [list(row) for row in self.neighbors],
            "weights": [list(row) for row in self.weights],
        }

    @classmethod
    def from_json(cls, document: dict[str, Any]) -> Topology:
        return cls(
            kind=TopologyKind(document["kind"]),
            nominal_degree=document["degree"],
            seed=document["seed"],
            neighbors=tuple(tuple(row) for row in document["neighbors"]),
            weights=tuple(tuple(row) for row in document["weights"]),
            sources=tuple(document["sources"]),
            targets=tuple(document["targets"]),
        )


def edge_weight(u: int, v: int, seed: int) -> float:
    """Symmetric, deterministic edge weight in ``[1.0, 1.8]``."""
    low, high = sorted((u, v))
    bucket = (low * 31 + high * 17 + seed * 13) % 9
    return round(1.0 + 0.1 * bucket, 4)


def _connect(adjacency: Adjacency, u: int, v: int) -> None:
    if u != v:
        adjacency[u].add(v)
        adjacency[v].add(u)


def _empty_adjacency(nodes: int) -> Adjacency:
    if nodes < 1:
        raise ValueError(f"nodes must be >= 1, got {nodes}")
    return [set() for _ in range(nodes)]


def _build(kind: TopologyKind, nominal_degree: int, seed: int, adjacency: Adjacency) -> Topology:
    neighbors = tuple(tuple(sorted(row)) for row in adjacency)
    weights = tuple(
        tuple(edge_weight(node, other, seed) for other in row) for node, row in enumerate(neighbors)
    )
    nodes = len(adjacency)
    return Topology(
        kind=kind,
        nominal_degree=nominal_degree,
        seed=seed,
        neighbors=neighbors,
        weights=weights,
        sources=(0,),
        targets=(nodes // 2,),
    )


def k_regular(nodes: int, degree: int, seed: int) -> Topology:
    """Circulant graph: each node links to its ``degree // 2`` closest nodes on each side.

    Odd degrees add the antipodal node, which keeps the graph exactly regular when the
    number of nodes is even.
    """
    adjacency = _empty_adjacency(nodes)
    effective_degree = min(max(0, degree), nodes - 1)
    for node in range(nodes):
        for step in range(1, effective_degree // 2 + 1):
            _connect(adjacency, node, (node + step) % nodes)
            _connect(adjacency, node, (node - step) % nodes)
    if effective_degree % 2 == 1:
        for node in range(nodes // 2):
            _connect(adjacency, node, node + nodes // 2)
    return _build(TopologyKind.K_REGULAR, effective_degree, seed, adjacency)


def _grid_offsets(degree: int) -> Iterable[tuple[int, int]]:
    yield from ((-1, 0), (1, 0), (0, -1), (0, 1))
    if degree >= 8:
        yield from ((-1, -1), (-1, 1), (1, -1), (1, 1))


def torus_grid(nodes: int, degree: int, seed: int) -> Topology:
    """2D torus with Von Neumann (``degree < 8``) or Moore (``degree >= 8``) neighborhoods."""
    adjacency = _empty_adjacency(nodes)
    columns = max(1, math.isqrt(nodes))
    rows = math.ceil(nodes / columns)
    for node in range(nodes):
        row, column = divmod(node, columns)
        for d_row, d_column in _grid_offsets(degree):
            other = ((row + d_row) % rows) * columns + (column + d_column) % columns
            if other < nodes:
                _connect(adjacency, node, other)
    nominal_degree = min(8 if degree >= 8 else 4, nodes - 1)
    return _build(TopologyKind.TORUS_GRID, nominal_degree, seed, adjacency)


def line(nodes: int, seed: int) -> Topology:
    """Path graph ``0 - 1 - ... - (nodes - 1)``: the worst case for propagation."""
    adjacency = _empty_adjacency(nodes)
    for node in range(nodes - 1):
        _connect(adjacency, node, node + 1)
    return _build(TopologyKind.LINE, min(2, nodes - 1), seed, adjacency)


_GENERATORS: dict[TopologyKind, Callable[[int, int, int], Topology]] = {
    TopologyKind.K_REGULAR: k_regular,
    TopologyKind.TORUS_GRID: torus_grid,
    TopologyKind.LINE: lambda nodes, _degree, seed: line(nodes, seed),
}


def generate(kind: TopologyKind, nodes: int, degree: int, seed: int) -> Topology:
    """Generate a topology of the given ``kind``."""
    return _GENERATORS[kind](nodes, degree, seed)
