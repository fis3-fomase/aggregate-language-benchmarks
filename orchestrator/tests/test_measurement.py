"""Measuring one experiment point on one target, every mode in its own process."""

import json
from dataclasses import replace
from pathlib import Path

import pytest

from aggbench.benchmarks import Benchmark
from aggbench.measurement import PointSpec, measure_point
from aggbench.runner_output import Mode
from aggbench.suites import CommProtocol, MemoryProtocol, Protocol, TimingProtocol
from aggbench.targets import Configuration, Target
from aggbench.topology import k_regular
from tests.reference import IN_MEMORY, PLAIN

PROTOCOL = Protocol(
    timing=TimingProtocol(warmup_rounds=2, measure_rounds=3, repetitions=4),
    memory=MemoryProtocol(warmup_rounds=2, measure_rounds=3),
    comm=CommProtocol(warmup_rounds=2),
)


@pytest.fixture
def point(tmp_path: Path) -> PointSpec:
    topology = k_regular(nodes=8, degree=2, seed=1)
    path = tmp_path / "topology.json"
    path.write_text(json.dumps(topology.to_json()), encoding="utf-8")
    return PointSpec(topology, path, Benchmark.GRADIENT, {}, PROTOCOL)


ALL_MODES = (Mode.TIMING, Mode.MEMORY, Mode.COMM)


def test_measures_every_requested_mode(
    reference_configuration: Configuration, point: PointSpec
) -> None:
    measured = measure_point(reference_configuration, point, ALL_MODES)
    assert measured.errors == {}
    assert measured.timing is not None
    assert len(measured.timing.wall_ns_per_node_round.samples) == 4
    assert measured.memory is not None
    assert measured.memory.retained_bytes_per_node == 1024.0
    assert measured.memory.peak_rss_mib is not None
    assert measured.comm is not None
    assert measured.comm.wire_format == "reference-json"


def test_skips_modes_not_requested(
    reference_configuration: Configuration, point: PointSpec
) -> None:
    measured = measure_point(reference_configuration, point, (Mode.COMM,))
    assert measured.timing is None
    assert measured.memory is None
    assert measured.comm is not None


def test_a_failing_mode_does_not_hide_the_others(
    reference_target: Target, point: PointSpec
) -> None:
    broken_memory = replace(reference_target, memory_command=("/nonexistent/memory-runner",))
    measured = measure_point(Configuration(broken_memory), point, (Mode.TIMING, Mode.MEMORY))
    assert measured.timing is not None
    assert measured.memory is None
    assert "cannot start" in measured.errors[Mode.MEMORY]


def test_passes_the_profile_to_the_runner(profiled_target: Target, point: PointSpec) -> None:
    measured = measure_point(Configuration(profiled_target, PLAIN), point, (Mode.COMM,))
    assert measured.comm is not None
    assert measured.comm.wire_format == "reference-json-plain"


def test_skips_modes_the_profile_excludes(profiled_target: Target, point: PointSpec) -> None:
    measured = measure_point(Configuration(profiled_target, IN_MEMORY), point, ALL_MODES)
    assert measured.errors == {}
    assert measured.timing is not None
    assert measured.memory is not None
    assert measured.comm is None
