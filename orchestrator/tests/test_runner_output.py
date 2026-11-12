"""Typed parsing of the single JSON line printed by a runner."""

from typing import Any

import pytest

from aggbench.runner_output import (
    CommOutput,
    MemoryOutput,
    Mode,
    NodeMessages,
    RunnerOutputError,
    TimingOutput,
    TimingSample,
    VerifyOutput,
    parse_output,
)


def test_parses_verify_output() -> None:
    output = parse_output(Mode.VERIFY, {"mode": "verify", "results": [0.0, None, 2]})
    assert output == VerifyOutput(results=(0.0, None, 2.0))


def test_parses_timing_output() -> None:
    document = {
        "mode": "timing",
        "cold_round_ns": 900,
        "samples": [{"wall_ns": 100, "cpu_ns": 90}, {"wall_ns": 110, "cpu_ns": None}],
        "checksum": 12.5,
    }
    assert parse_output(Mode.TIMING, document) == TimingOutput(
        cold_round_ns=900,
        samples=(TimingSample(wall_ns=100, cpu_ns=90), TimingSample(wall_ns=110, cpu_ns=None)),
        checksum=12.5,
    )


def test_parses_memory_output() -> None:
    document = {
        "mode": "memory",
        "retained_bytes": 2048,
        "allocated_bytes": None,
        "peak_rss_kib": 4096,
    }
    assert parse_output(Mode.MEMORY, document) == MemoryOutput(
        retained_bytes=2048, allocated_bytes=None, peak_rss_kib=4096
    )


def test_parses_comm_output() -> None:
    document = {
        "mode": "comm",
        "wire_format": "fcpp-osstream",
        "nodes": [{"entries": 1, "max_depth": None, "bytes_to": [28, 28], "broadcastable": True}],
    }
    assert parse_output(Mode.COMM, document) == CommOutput(
        wire_format="fcpp-osstream",
        nodes=(NodeMessages(entries=1, max_depth=None, bytes_to=(28, 28), broadcastable=True),),
    )


@pytest.mark.parametrize(
    ("mode", "document", "message"),
    [
        (Mode.VERIFY, {"mode": "timing"}, "expected mode 'verify'"),
        (Mode.VERIFY, {"mode": "verify"}, "missing field 'results'"),
        (Mode.TIMING, {"mode": "timing", "cold_round_ns": 1.5, "samples": [], "checksum": 0},
         "'cold_round_ns' must be an integer"),
        (Mode.TIMING, {"mode": "timing", "cold_round_ns": 1, "samples": [], "checksum": 0},
         "at least one sample"),
        (Mode.MEMORY, {"mode": "memory", "retained_bytes": "1", "allocated_bytes": None,
                       "peak_rss_kib": None}, "'retained_bytes' must be an integer or null"),
        (Mode.MEMORY, {"mode": "memory", "retained_bytes": 1, "allocated_bytes": None},
         "missing field 'peak_rss_kib'"),
        (Mode.COMM, {"mode": "comm", "wire_format": "x-y", "nodes": [{"entries": 1}]},
         "missing field 'max_depth'"),
    ],
)  # fmt: skip
def test_rejects_contract_violations(mode: Mode, document: dict[str, Any], message: str) -> None:
    with pytest.raises(RunnerOutputError, match=message):
        parse_output(mode, document)


def test_booleans_are_not_integers() -> None:
    document = {
        "mode": "memory",
        "retained_bytes": True,
        "allocated_bytes": None,
        "peak_rss_kib": None,
    }
    with pytest.raises(RunnerOutputError, match="integer"):
        parse_output(Mode.MEMORY, document)
