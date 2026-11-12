"""Benchmark suites: protocol parameters and experiment grids."""

from dataclasses import replace
from pathlib import Path

import pytest

from aggbench.benchmarks import Benchmark
from aggbench.runner_output import Mode
from aggbench.suites import ExperimentPoint, TimingProtocol, load_suite, protocol_json
from aggbench.topology import TopologyKind

SUITE = """
name = "tiny"
description = "Two experiments"
seed = 3
modes = ["timing", "comm"]

[protocol.timing]
warmup_rounds = 5
warmup_node_rounds = 1000
measure_rounds = 10
repetitions = 3

[protocol.memory]
warmup_rounds = 2
measure_rounds = 4

[protocol.comm]
warmup_rounds = 4

[[experiments]]
axis = "workloads"
topology = "k_regular"
nodes = [16, 32]
degrees = [4]
benchmarks = ["noop", "gradient"]

[[experiments]]
axis = "call_depth"
topology = "line"
nodes = [8]
degrees = [2]
benchmarks = ["call_depth"]
params = { depth = [1, 4] }
"""


@pytest.fixture
def suite_file(tmp_path: Path) -> Path:
    path = tmp_path / "tiny.toml"
    path.write_text(SUITE, encoding="utf-8")
    return path


def test_loads_metadata_and_protocol(suite_file: Path) -> None:
    suite = load_suite(suite_file)
    assert (suite.name, suite.seed) == ("tiny", 3)
    assert suite.modes == (Mode.TIMING, Mode.COMM)
    assert suite.protocol.timing == TimingProtocol(5, 10, 3, warmup_node_rounds=1000)
    assert suite.protocol.memory.measure_rounds == 4
    assert suite.protocol.comm.warmup_rounds == 4


def test_expands_the_experiment_grid(suite_file: Path) -> None:
    points = load_suite(suite_file).points()
    assert len(points) == 2 * 2 + 2
    assert points[0] == ExperimentPoint(
        "workloads", TopologyKind.K_REGULAR, 16, 4, Benchmark.NOOP, {}
    )
    assert points[-1] == ExperimentPoint(
        "call_depth", TopologyKind.LINE, 8, 2, Benchmark.CALL_DEPTH, {"depth": 4}
    )


def test_warmup_covers_a_minimum_number_of_node_rounds() -> None:
    timing = TimingProtocol(warmup_rounds=5, measure_rounds=10, repetitions=3,
                            warmup_node_rounds=1000)  # fmt: skip
    assert timing.effective_warmup_rounds(nodes=16) == 63
    assert timing.effective_warmup_rounds(nodes=4096) == 5


def test_overrides_replace_protocol_values(suite_file: Path) -> None:
    suite = load_suite(suite_file)
    quick = suite.with_timing(replace(suite.protocol.timing, repetitions=1))
    assert quick.protocol.timing.repetitions == 1
    assert suite.protocol.timing.repetitions == 3


@pytest.mark.parametrize(
    ("original", "broken", "message"),
    [
        ('benchmarks = ["call_depth"]', 'benchmarks = ["call_deep"]', "call_deep"),
        ("params = { depth = [1, 4] }", "params = { dept = [1, 4] }", "dept"),
        ('modes = ["timing", "comm"]', 'modes = ["verify"]', "verify"),
        ('topology = "line"', 'topology = "ring"', "ring"),
        ("repetitions = 3", "repetitions = 0", "repetitions"),
        ("measure_rounds = 4", "measure_rounds = 0", "measure_rounds"),
        ("[protocol.comm]\nwarmup_rounds = 4", "[protocol.comm]\nwarmup_rounds = 0", "comm"),
    ],
)
def test_rejects_invalid_suites(tmp_path: Path, original: str, broken: str, message: str) -> None:
    path = tmp_path / "broken.toml"
    path.write_text(SUITE.replace(original, broken), encoding="utf-8")
    with pytest.raises(ValueError, match=message):
        load_suite(path)


@pytest.mark.parametrize("name", ["smoke", "full"])
def test_repository_suites_are_valid(name: str) -> None:
    suites = Path(__file__).resolve().parents[2] / "suites"
    assert load_suite(suites / f"{name}.toml").points()


def test_protocol_json_reports_effective_warmup(suite_file: Path) -> None:
    document = protocol_json(load_suite(suite_file).protocol, nodes=16)
    assert document["timing"]["warmup_rounds"] == 63
    assert document["memory"] == {"warmup_rounds": 2, "measure_rounds": 4}
    assert document["comm"] == {"warmup_rounds": 4}
