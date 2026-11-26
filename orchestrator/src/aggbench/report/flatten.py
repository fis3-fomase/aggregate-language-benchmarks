"""One flat row per record, for spreadsheets, pandas, R or PGFPlots."""

from __future__ import annotations

import json
from collections.abc import Mapping
from typing import Any

from aggbench.report.loading import Record

COLUMNS = (
    "run_id", "target_id", "profile", "language", "backend", "calculus", "runtime",
    "framework_version",
    "suite", "axis", "benchmark", "params", "topology_id", "nodes", "mean_degree",
    "wall_ns_median", "wall_ns_q1", "wall_ns_q3", "cpu_ns_median", "cold_round_ns",
    "node_rounds_per_second", "peak_rss_mib", "retained_bytes_per_node",
    "alloc_bytes_per_node_round", "wire_format", "export_entries_mean", "export_max_depth",
    "packet_bytes_per_node_mean", "delivered_bytes_per_link_mean", "anisotropic_ratio", "errors",
)  # fmt: skip


def _section(record: Record, name: str) -> Mapping[str, Any]:
    return record.get(name) or {}


def _distribution(timing: Mapping[str, Any], name: str) -> Mapping[str, Any]:
    return timing.get(name) or {}


def flatten(record: Record) -> dict[str, Any]:
    target, experiment = record["target"], record["experiment"]
    topology = experiment["topology"]
    timing = _section(record, "timing")
    wall = _distribution(timing, "wall_ns_per_node_round")
    memory, comm = _section(record, "memory"), _section(record, "communication")
    return {
        "run_id": record["run_id"],
        "target_id": target["id"],
        "profile": (target.get("profile") or {}).get("id"),
        "language": target["language"],
        "backend": target["backend"],
        "calculus": target["calculus"],
        "runtime": target["runtime"],
        "framework_version": target["framework_version"],
        "suite": record["suite"],
        "axis": experiment["axis"],
        "benchmark": experiment["benchmark"],
        "params": json.dumps(experiment["params"], sort_keys=True),
        "topology_id": topology["id"],
        "nodes": topology["nodes"],
        "mean_degree": topology["mean_degree"],
        "wall_ns_median": wall.get("median"),
        "wall_ns_q1": wall.get("q1"),
        "wall_ns_q3": wall.get("q3"),
        "cpu_ns_median": _distribution(timing, "cpu_ns_per_node_round").get("median"),
        "cold_round_ns": timing.get("cold_round_ns_per_node"),
        "node_rounds_per_second": timing.get("node_rounds_per_second"),
        "peak_rss_mib": memory.get("peak_rss_mib"),
        "retained_bytes_per_node": memory.get("retained_bytes_per_node"),
        "alloc_bytes_per_node_round": memory.get("alloc_bytes_per_node_round"),
        "wire_format": comm.get("wire_format"),
        "export_entries_mean": comm.get("export_entries_mean"),
        "export_max_depth": comm.get("export_max_depth"),
        "packet_bytes_per_node_mean": comm.get("packet_bytes_per_node_mean"),
        "delivered_bytes_per_link_mean": comm.get("delivered_bytes_per_link_mean"),
        "anisotropic_ratio": comm.get("anisotropic_ratio"),
        "errors": "; ".join(f"{mode}: {message}" for mode, message in record["errors"].items()),
    }
