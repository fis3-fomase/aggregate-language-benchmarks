"""The workloads, as Phyelds ``@aggregate`` programs (see ``docs/runner-contract.md``)."""

import math
from collections.abc import Callable

from phyelds.calculus import aggregate, align, exchange, neighbors, remember_and_evolve
from phyelds.libraries.device import local_id, sense

from aggbench_phyelds.params import Params
from aggbench_phyelds.sensors import IS_SOURCE, IS_TARGET, WEIGHTS

CHANNEL_WIDTH = 0.5
"""Slack added to the source-target distance when deciding channel membership."""


@aggregate
def noop(_params: Params) -> float:
    return 0.0


@aggregate
def state_counter(_params: Params) -> float:
    return float(remember_and_evolve(0, lambda count: count + 1))


@aggregate
def nbr_min(_params: Params) -> float:
    return float(neighbors(float(local_id())).min())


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
    return float(send(0.0 if is_source else through_neighbors))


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
    return float(send(min(local, gossiped.min())))


WORKLOADS: dict[str, Callable[[Params], float]] = {
    "noop": noop,
    "state_counter": state_counter,
    "nbr_min": nbr_min,
    "gradient": gradient,
    "channel": channel,
}


def program_for(benchmark: str, params: Params) -> Callable[[], float]:
    """The program of ``benchmark`` with ``params``, as ``run_round`` runs it."""
    workload = WORKLOADS[benchmark]
    return lambda: workload(params)
