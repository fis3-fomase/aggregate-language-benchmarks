"""Assemble measurement records (schema v2), one JSON object per experiment point."""

from __future__ import annotations

import datetime as dt
from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any

from aggbench.measurement import PointMeasurement, PointSpec
from aggbench.suites import protocol_json
from aggbench.targets import Target
from aggbench.topology import Topology

SCHEMA_VERSION = 2


@dataclass(frozen=True)
class RunInfo:
    """Identity of one benchmark campaign, shared by all its records."""

    run_id: str
    suite: str
    environment: Mapping[str, Any] = field(hash=False)

    @classmethod
    def start(cls, suite: str, environment: Mapping[str, Any], now: dt.datetime) -> RunInfo:
        return cls(f"{suite}-{now:%Y%m%dT%H%M%SZ}", suite, environment)


def _target_json(target: Target, framework_version: str) -> dict[str, Any]:
    return {
        "id": target.id,
        "language": target.language.name,
        "backend": target.backend,
        "calculus": target.language.calculus.value,
        "runtime": target.runtime.value,
        "display_name": target.display_name,
        "framework_version": framework_version,
        "timing_includes_serialization": target.timing_includes_serialization,
    }


def _topology_json(topology: Topology) -> dict[str, Any]:
    return {
        "id": topology.id,
        "kind": topology.kind.value,
        "nodes": topology.nodes,
        "nominal_degree": topology.nominal_degree,
        "mean_degree": round(topology.mean_degree, 3),
        "directed_edges": topology.directed_edges,
    }


def build_record(
    run: RunInfo,
    *,
    target: Target,
    framework_version: str,
    axis: str,
    point: PointSpec,
    measurement: PointMeasurement,
    timestamp: dt.datetime,
) -> dict[str, Any]:
    timing, memory, comm = measurement.timing, measurement.memory, measurement.comm
    return {
        "schema_version": SCHEMA_VERSION,
        "run_id": run.run_id,
        "timestamp_utc": timestamp.isoformat(),
        "suite": run.suite,
        "target": _target_json(target, framework_version),
        "experiment": {
            "axis": axis,
            "benchmark": point.benchmark.value,
            "params": dict(point.params),
            "topology": _topology_json(point.topology),
        },
        "protocol": protocol_json(point.protocol, point.topology.nodes),
        "timing": None if timing is None else timing.to_json(),
        "memory": None if memory is None else memory.to_json(),
        "communication": None if comm is None else comm.to_json(),
        "errors": {mode.value: message for mode, message in measurement.errors.items()},
        "environment": dict(run.environment),
    }
