"""Measurement records (schema v3) written as JSON lines."""

import datetime as dt
import json
from pathlib import Path

import jsonschema

from aggbench.benchmarks import Benchmark
from aggbench.measurement import PointMeasurement, PointSpec
from aggbench.records import RunInfo, build_record
from aggbench.runner_output import Mode
from aggbench.stats import Distribution
from aggbench.suites import CommProtocol, MemoryProtocol, Protocol, TimingProtocol
from aggbench.summaries import MemorySummary, TimingSummary
from aggbench.targets import Configuration, Target
from aggbench.topology import k_regular
from tests.reference import IN_MEMORY

SCHEMA = json.loads(
    (Path(__file__).resolve().parents[2] / "spec/schemas/measurement-record.schema.json").read_text(
        encoding="utf-8"
    )
)
NOW = dt.datetime(2026, 11, 11, 17, 19, 15, tzinfo=dt.UTC)
PROTOCOL = Protocol(
    TimingProtocol(warmup_rounds=2, measure_rounds=3, repetitions=2, warmup_node_rounds=64),
    MemoryProtocol(warmup_rounds=2, measure_rounds=3),
    CommProtocol(warmup_rounds=4),
)
POINT = PointSpec(
    k_regular(16, 4, 1), Path("/tmp/t.json"), Benchmark.CALL_DEPTH, {"depth": 4}, PROTOCOL
)
MEASUREMENT = PointMeasurement(
    timing=TimingSummary(Distribution.of([100.0, 120.0]), None, 900.0, 42.0),
    memory=MemorySummary(12.5, 2048.0, None),
    comm=None,
    errors={Mode.COMM: "exit code 1: boom"},
)
ENVIRONMENT = {
    "cpu": "Test CPU", "cpus_logical": 4, "cpu_affinity": [2], "memory_gib": 16.0,
    "os": "Linux", "arch": "x86_64", "commit": "abc123", "in_container": True,
}  # fmt: skip


def test_run_id_combines_suite_and_start_time() -> None:
    assert RunInfo.start("smoke", ENVIRONMENT, NOW).run_id == "smoke-20261111T171915Z"


def test_record_matches_schema(reference_target: Target) -> None:
    record = build_record(
        RunInfo.start("smoke", ENVIRONMENT, NOW),
        configuration=Configuration(reference_target),
        framework_version="1.0.0",
        axis="call_depth",
        point=POINT,
        measurement=MEASUREMENT,
        timestamp=NOW,
    )
    jsonschema.validate(record, SCHEMA)


def test_record_content(reference_target: Target) -> None:
    record = build_record(
        RunInfo.start("smoke", ENVIRONMENT, NOW),
        configuration=Configuration(reference_target),
        framework_version="1.0.0",
        axis="call_depth",
        point=POINT,
        measurement=MEASUREMENT,
        timestamp=NOW,
    )
    assert record["target"]["id"] == "reference/python"
    assert record["target"]["backend"] == "python"
    assert record["target"]["framework_version"] == "1.0.0"
    assert record["experiment"]["params"] == {"depth": 4}
    assert record["experiment"]["topology"]["id"] == "kreg_n16_k4_s1"
    assert record["protocol"]["timing"]["warmup_rounds"] == 4
    assert record["timing"]["wall_ns_per_node_round"]["median"] == 110.0
    assert record["target"]["profile"] is None
    assert record["communication"] is None
    assert record["errors"] == {"comm": "exit code 1: boom"}


def test_record_describes_the_profile(profiled_target: Target) -> None:
    record = build_record(
        RunInfo.start("smoke", ENVIRONMENT, NOW),
        configuration=Configuration(profiled_target, IN_MEMORY),
        framework_version="1.0.0",
        axis="call_depth",
        point=POINT,
        measurement=PointMeasurement(),
        timestamp=NOW,
    )
    jsonschema.validate(record, SCHEMA)
    assert record["target"]["id"] == "reference/python"
    assert record["target"]["profile"] == {
        "id": "in-memory",
        "display_name": "In memory",
        "description": "No wire format",
        "default": False,
        "modes": ["timing", "memory"],
    }
