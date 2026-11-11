import tracemalloc
from collections.abc import Iterator

import pytest

from aggbench_phyelds.cpython_probes import CPythonProbes
from aggbench_phyelds.probes import platform_probes


@pytest.fixture
def probes() -> Iterator[CPythonProbes]:
    yield CPythonProbes()
    tracemalloc.stop()


def test_cpython_gets_its_own_probes() -> None:
    assert isinstance(platform_probes(), CPythonProbes)


def test_measures_wall_and_cpu_time_of_the_work(probes: CPythonProbes) -> None:
    measured = probes.measure(lambda: float(sum(range(100_000))))

    assert measured.value == 4_999_950_000.0
    assert measured.wall_ns > 0
    assert measured.cpu_ns is not None
    assert measured.cpu_ns > 0


def test_live_bytes_count_the_objects_allocated_since_tracking_started(
    probes: CPythonProbes,
) -> None:
    probes.start_heap_tracking()
    before = probes.live_bytes()
    kept = bytearray(1_000_000)
    after = probes.live_bytes()

    assert before is not None
    assert after is not None
    assert after - before >= len(kept)


def test_heap_is_not_tracked_unless_asked(probes: CPythonProbes) -> None:
    assert not tracemalloc.is_tracing()


def test_cumulative_allocation_is_not_measurable(probes: CPythonProbes) -> None:
    calls: list[str] = []

    assert probes.allocated_bytes(lambda: calls.append("work")) is None
    assert calls == ["work"]
