"""Executable specification of the workloads under synchronous double-buffered rounds.

Every round, all nodes compute in lock-step; a node sees the values its neighbors shared
in the *previous* round, plus its own current value. In round 1 no message has been
delivered yet, so a node only sees itself. Unreachable distances are ``math.inf``.
"""

from __future__ import annotations

import math
from collections.abc import Callable, Sequence

from aggbench.benchmarks import (
    CHANNEL_WIDTH,
    PAYLOAD_STEP,
    WIDTH_STRIDE,
    Benchmark,
    Params,
)
from aggbench.topology import Topology

Values = list[float]


def _visible_peers(topology: Topology, node: int, round_index: int) -> tuple[int, ...]:
    """Devices whose shared value ``node`` observes in ``round_index`` (itself first)."""
    if round_index == 1:
        return (node,)
    return (node, *topology.neighbors[node])


def _per_node(topology: Topology, compute: Callable[[int], float]) -> Values:
    return [compute(node) for node in range(topology.nodes)]


def _noop(topology: Topology, _params: Params, _rounds: int) -> Values:
    return [0.0] * topology.nodes


def _state_counter(topology: Topology, _params: Params, rounds: int) -> Values:
    return [float(rounds)] * topology.nodes


def _nbr_min(topology: Topology, _params: Params, rounds: int) -> Values:
    return _per_node(topology, lambda node: float(min(_visible_peers(topology, node, rounds))))


def _gradient_round(topology: Topology, sources: Sequence[int], previous: Values | None) -> Values:
    def distance(node: int) -> float:
        if node in sources:
            return 0.0
        if previous is None:
            return math.inf
        candidates = (
            previous[other] + weight
            for other, weight in zip(topology.neighbors[node], topology.weights[node], strict=True)
        )
        return min(candidates, default=math.inf)

    return _per_node(topology, distance)


def _gradient(topology: Topology, _params: Params, rounds: int) -> Values:
    distances: Values | None = None
    for _ in range(rounds):
        distances = _gradient_round(topology, topology.sources, distances)
    assert distances is not None
    return distances


def _gossip_min_round(topology: Topology, local: Values, previous: Values | None) -> Values:
    def minimum(node: int) -> float:
        if previous is None:
            return local[node]
        observed = (previous[peer] for peer in _visible_peers(topology, node, round_index=2))
        return min(local[node], *observed)

    return _per_node(topology, minimum)


def _target_distances(topology: Topology, to_source: Values) -> Values:
    """Source distance known at targets, ``inf`` elsewhere: the value gossiped by channel."""
    return _per_node(
        topology, lambda node: to_source[node] if node in topology.targets else math.inf
    )


def _channel(topology: Topology, _params: Params, rounds: int) -> Values:
    to_source: Values | None = None
    to_target: Values | None = None
    between: Values | None = None
    for _ in range(rounds):
        to_source = _gradient_round(topology, topology.sources, to_source)
        to_target = _gradient_round(topology, topology.targets, to_target)
        between = _gossip_min_round(topology, _target_distances(topology, to_source), between)
    assert to_source is not None and to_target is not None and between is not None

    def in_channel(node: int) -> float:
        width = between[node]
        on_path = to_source[node] + to_target[node] <= width + CHANNEL_WIDTH
        return 1.0 if math.isfinite(width) and on_path else 0.0

    return _per_node(topology, in_channel)


def _call_depth(topology: Topology, params: Params, rounds: int) -> Values:
    return [value + params.depth for value in _nbr_min(topology, params, rounds)]


def _comm_width(topology: Topology, params: Params, rounds: int) -> Values:
    def total(node: int) -> float:
        peers = _visible_peers(topology, node, rounds)
        return float(
            sum(min(peer * WIDTH_STRIDE + k for peer in peers) for k in range(params.width))
        )

    return _per_node(topology, total)


def _domain_branch(topology: Topology, params: Params, rounds: int) -> Values:
    def aligned_min(node: int) -> float:
        domain = node % params.branches
        peers = _visible_peers(topology, node, rounds)
        return float(min(peer for peer in peers if peer % params.branches == domain))

    return _per_node(topology, aligned_min)


def _vector_payload(topology: Topology, params: Params, rounds: int) -> Values:
    last = params.payload_len - 1

    def first_plus_last(node: int) -> float:
        peers = _visible_peers(topology, node, rounds)
        first = sum(float(peer + 1) for peer in peers)
        tail = sum(float(peer + 1) + last * PAYLOAD_STEP for peer in peers)
        return first + tail

    return _per_node(topology, first_plus_last)


_SEMANTICS: dict[Benchmark, Callable[[Topology, Params, int], Values]] = {
    Benchmark.NOOP: _noop,
    Benchmark.STATE_COUNTER: _state_counter,
    Benchmark.NBR_MIN: _nbr_min,
    Benchmark.GRADIENT: _gradient,
    Benchmark.CHANNEL: _channel,
    Benchmark.CALL_DEPTH: _call_depth,
    Benchmark.COMM_WIDTH: _comm_width,
    Benchmark.DOMAIN_BRANCH: _domain_branch,
    Benchmark.VECTOR_PAYLOAD: _vector_payload,
}

assert set(_SEMANTICS) == set(Benchmark), "every benchmark needs reference semantics"


def simulate(topology: Topology, benchmark: Benchmark, params: Params, rounds: int) -> Values:
    """Per-node results after ``rounds`` synchronous rounds of ``benchmark``."""
    if rounds < 1:
        raise ValueError(f"rounds must be >= 1, got {rounds}")
    return _SEMANTICS[benchmark](topology, params, rounds)
