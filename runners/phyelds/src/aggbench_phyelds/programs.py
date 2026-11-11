"""
The workloads, as Phyelds ``@aggregate`` programs (see ``docs/runner-contract.md``).

No ``@aggregate`` function calls itself: on CPython, ``@aggregate`` runs a rewritten copy of
the function in which the recursive call skips the alignment point of the function, while
MicroPython, rewritten at build time, enters it. Recursion goes through plain functions
instead, so that both runtimes align the same paths.
"""

import math
from collections.abc import Callable

from phyelds.calculus import aggregate, align, exchange, neighbors, remember_and_evolve
from phyelds.libraries.device import local_id, sense

from aggbench_phyelds.params import Params
from aggbench_phyelds.sensors import IS_SOURCE, IS_TARGET, PAYLOAD, WEIGHTS

CHANNEL_WIDTH = 0.5
"""Slack added to the source-target distance when deciding channel membership."""

WIDTH_STRIDE = 100
"""Exchange ``k`` of device ``i`` in ``comm_width`` shares ``i * WIDTH_STRIDE + k``."""


@aggregate
def noop(_params: Params) -> float:
    return 0.0


@aggregate
def state_counter(_params: Params) -> float:
    return remember_and_evolve(0.0, lambda count: count + 1)


@aggregate
def nbr_min(_params: Params) -> float:
    return neighbors(float(local_id())).min()


@aggregate
def gradient(_params: Params) -> float:
    return metric(sense(IS_SOURCE))


@aggregate
def metric(is_source: bool) -> float:
    """Bellman-Ford distance from the devices where ``is_source`` holds."""
    _, distances, send = exchange(math.inf)
    weights = sense(WEIGHTS)
    through_neighbors = min(
        (distance + weights[neighbor] for neighbor, distance in distances.exclude_self().items()),
        default=math.inf,
    )
    return send(0.0 if is_source else through_neighbors)


@aggregate
def channel(_params: Params) -> float:
    is_target = sense(IS_TARGET)
    with align("g_src"):
        to_source = metric(sense(IS_SOURCE))
    with align("g_dst"):
        to_target = metric(is_target)
    with align("g_bet"):
        between = gossip_min(to_source if is_target else math.inf)
    on_path = to_source + to_target <= between + CHANNEL_WIDTH
    return 1.0 if math.isfinite(between) and on_path else 0.0


@aggregate
def gossip_min(local: float) -> float:
    """The least ``local`` value seen so far in the network."""
    _, gossiped, send = exchange(math.inf)
    return send(min(local, gossiped.min()))


@aggregate
def call_depth(params: Params) -> float:
    return nested(params.depth, float(local_id()))


def nested(depth: int, value: float) -> float:
    """Neighbor minimum of ``value`` under ``depth - 1`` nested alignment scopes, plus one each."""
    if depth <= 1:
        return neighbors(value).min() + 1
    with align("d"):
        return nested(depth - 1, value) + 1


@aggregate
def comm_width(params: Params) -> float:
    uid = local_id()
    return sum(aligned_min(key, float(uid * WIDTH_STRIDE + key)) for key in range(params.width))


def aligned_min(key: int, value: float) -> float:
    """Neighbor minimum of ``value`` under the alignment scope ``key``."""
    with align(key):
        return neighbors(value).min()


@aggregate
def domain_branch(params: Params) -> float:
    uid = local_id()
    return tree(branch_levels(params.branches), uid % params.branches, float(uid))


def branch_levels(branches: int) -> int:
    """Depth of the binary branch tree that separates ``branches`` domains: ceil(log2)."""
    levels = 0
    while 1 << levels < branches:
        levels += 1
    return levels


def tree(level: int, partition: int, value: float) -> float:
    """Neighbor minimum of ``value`` after ``level`` branches on the bits of ``partition``."""
    if level == 0:
        return neighbors(value).min()
    return branch_on_bit(level, partition, value)


@aggregate
def branch_on_bit(level: int, partition: int, value: float) -> float:
    """Both arms do the same on purpose: only the branch alignment separates the domains."""
    if (partition >> (level - 1)) & 1:
        return tree(level - 1, partition, value)
    else:
        return tree(level - 1, partition, value)


@aggregate
def vector_payload(_params: Params) -> float:
    payloads = neighbors(sense(PAYLOAD))
    total = [sum(component) for component in zip(*payloads)]
    return total[0] + total[-1]


WORKLOADS: dict[str, Callable[[Params], float]] = {
    "noop": noop,
    "state_counter": state_counter,
    "nbr_min": nbr_min,
    "gradient": gradient,
    "channel": channel,
    "call_depth": call_depth,
    "comm_width": comm_width,
    "domain_branch": domain_branch,
    "vector_payload": vector_payload,
}


def program_for(benchmark: str, params: Params) -> Callable[[], float]:
    """The program of ``benchmark`` with ``params``, as ``run_round`` runs it."""
    workload = WORKLOADS[benchmark]
    return lambda: workload(params)
