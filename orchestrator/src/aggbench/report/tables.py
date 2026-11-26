"""Summary tables: canonical-workload ranking and resource usage."""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Iterable, Mapping
from dataclasses import dataclass, replace
from typing import Any

from aggbench.report.loading import Record
from aggbench.stats import geometric_mean

WORKLOADS_AXIS = "workloads"
CANONICAL_WORKLOADS = ("noop", "state_counter", "nbr_min", "gradient", "channel")
RESOURCE_WORKLOAD = "gradient"


@dataclass(frozen=True)
class WorkloadRow:
    configuration_id: str
    calculus: str
    runtime: str
    medians: Mapping[str, float | None]
    geomean: float | None
    relative: float | None


@dataclass(frozen=True)
class ResourceRow:
    configuration_id: str
    peak_rss_mib: float | None
    retained_bytes_per_node: float | None
    alloc_bytes_per_node_round: float | None
    packet_bytes_per_node_mean: float | None
    export_entries_mean: float | None
    wire_format: str | None


def _configuration_id(record: Record) -> str:
    """``<language>/<backend>``, followed by ``@<profile>`` when the target ran in a profile."""
    target = record["target"]
    profile = target.get("profile")
    return target["id"] if profile is None else f"{target['id']}@{profile['id']}"


def _workload_records(records: Iterable[Record]) -> dict[str, dict[str, Record]]:
    by_configuration: dict[str, dict[str, Record]] = defaultdict(dict)
    for record in records:
        experiment = record["experiment"]
        if experiment["axis"] == WORKLOADS_AXIS:
            by_configuration[_configuration_id(record)][experiment["benchmark"]] = record
    return by_configuration


def _wall_median(record: Record | None) -> float | None:
    timing = (record or {}).get("timing") or {}
    distribution: dict[str, Any] = timing.get("wall_ns_per_node_round") or {}
    return distribution.get("median")


def _row(configuration_id: str, workloads: Mapping[str, Record]) -> WorkloadRow:
    medians = {name: _wall_median(workloads.get(name)) for name in CANONICAL_WORKLOADS}
    present = [value for value in medians.values() if value is not None]
    complete = len(present) == len(CANONICAL_WORKLOADS)
    target = next(iter(workloads.values()))["target"]
    return WorkloadRow(
        configuration_id=configuration_id,
        calculus=target["calculus"],
        runtime=target["runtime"],
        medians=medians,
        geomean=geometric_mean(present) if complete else None,
        relative=None,
    )


def _ranking_key(row: WorkloadRow) -> tuple[bool, float, str]:
    return (row.geomean is None, row.geomean or 0.0, row.configuration_id)


def workload_rows(records: Iterable[Record]) -> list[WorkloadRow]:
    """Configurations ranked by the geometric mean of their canonical-workload medians."""
    rows = sorted(
        (_row(key, workloads) for key, workloads in _workload_records(records).items()),
        key=_ranking_key,
    )
    best = rows[0].geomean if rows else None
    return [
        replace(row, relative=row.geomean / best) if row.geomean is not None and best else row
        for row in rows
    ]


def resource_rows(records: Iterable[Record]) -> list[ResourceRow]:
    """Memory and communication footprint of each configuration on the gradient workload."""
    rows = []
    for configuration_id, workloads in sorted(_workload_records(records).items()):
        record = workloads.get(RESOURCE_WORKLOAD)
        if record is None:
            continue
        memory = record.get("memory") or {}
        comm = record.get("communication") or {}
        rows.append(
            ResourceRow(
                configuration_id=configuration_id,
                peak_rss_mib=memory.get("peak_rss_mib"),
                retained_bytes_per_node=memory.get("retained_bytes_per_node"),
                alloc_bytes_per_node_round=memory.get("alloc_bytes_per_node_round"),
                packet_bytes_per_node_mean=comm.get("packet_bytes_per_node_mean"),
                export_entries_mean=comm.get("export_entries_mean"),
                wire_format=comm.get("wire_format"),
            )
        )
    return rows
