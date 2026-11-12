import tracemalloc
from collections.abc import Iterator

import pytest

from aggbench_phyelds import memory
from aggbench_phyelds.cpython_probes import CPythonProbes
from tests.builders import ROUNDS, experiment
from tests.fakes import ALLOCATED, PEAK_RSS_KIB, FakeProbes


@pytest.fixture
def cpython_probes() -> Iterator[CPythonProbes]:
    yield CPythonProbes()
    tracemalloc.stop()


def test_reports_the_bytes_retained_by_the_network_and_allocated_by_rounds() -> None:
    probes = FakeProbes(live=[1000, 5000])

    document = memory.run(experiment("gradient"), probes)

    rounds = ROUNDS.measure
    assert document["retained_bytes"] == 4000
    assert document["allocated_bytes"] == rounds * ALLOCATED
    assert document["peak_rss_kib"] == PEAK_RSS_KIB
    assert probes.events == (
        ["track", "collect", "live", "collect", "live"] + ["allocated"] * rounds + ["peak"]
    )


def test_retained_bytes_are_null_where_live_bytes_are_not_measurable() -> None:
    document = memory.run(experiment("gradient"), FakeProbes(live=[None, None]))

    assert document["retained_bytes"] is None


def test_cpython_measures_retained_bytes_only(cpython_probes: CPythonProbes) -> None:
    document = memory.run(experiment("gradient"), cpython_probes)

    assert document["retained_bytes"] > 0
    assert document["allocated_bytes"] is None
    assert document["peak_rss_kib"] > 0
