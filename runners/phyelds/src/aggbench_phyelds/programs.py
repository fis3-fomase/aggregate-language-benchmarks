"""The workloads, as Phyelds ``@aggregate`` programs (see ``docs/runner-contract.md``)."""

from collections.abc import Callable

from phyelds.calculus import aggregate

from aggbench_phyelds.params import Params


@aggregate
def noop(_params: Params) -> float:
    return 0.0


WORKLOADS: dict[str, Callable[[Params], float]] = {
    "noop": noop,
}


def program_for(benchmark: str, params: Params) -> Callable[[], float]:
    """The program of ``benchmark`` with ``params``, as ``run_round`` runs it."""
    workload = WORKLOADS[benchmark]
    return lambda: workload(params)
