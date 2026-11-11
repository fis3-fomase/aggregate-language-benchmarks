"""Normalise raw runner outputs into metrics comparable across targets and sizes.

Runners report totals (nanoseconds of a whole window, bytes of a whole network); every
normalisation happens here, once, for all languages.
"""

from __future__ import annotations

import statistics
from dataclasses import dataclass
from typing import Any

from aggbench.runner_output import (
    CommOutput,
    MemoryOutput,
    NodeMessages,
    RunnerOutputError,
    TimingOutput,
)
from aggbench.stats import JSON_DECIMALS, Distribution
from aggbench.topology import Topology

NANOS_PER_SECOND = 1e9
KIB_PER_MIB = 1024


def _rounded(value: float | None) -> float | None:
    return None if value is None else round(value, JSON_DECIMALS)


@dataclass(frozen=True)
class TimingSummary:
    wall_ns_per_node_round: Distribution
    cpu_ns_per_node_round: Distribution | None
    cold_round_ns_per_node: float
    checksum: float

    @property
    def node_rounds_per_second(self) -> float:
        return NANOS_PER_SECOND / self.wall_ns_per_node_round.median

    def to_json(self) -> dict[str, Any]:
        cpu = self.cpu_ns_per_node_round
        return {
            "wall_ns_per_node_round": self.wall_ns_per_node_round.to_json(),
            "cpu_ns_per_node_round": None if cpu is None else cpu.to_json(),
            "cold_round_ns_per_node": _rounded(self.cold_round_ns_per_node),
            "node_rounds_per_second": _rounded(self.node_rounds_per_second),
            "checksum": self.checksum,
        }


def summarise_timing(output: TimingOutput, nodes: int, measure_rounds: int) -> TimingSummary:
    node_rounds = nodes * measure_rounds
    cpu_samples = [sample.cpu_ns for sample in output.samples]
    cpu = (
        None
        if any(sample is None for sample in cpu_samples)
        else Distribution.of(sample / node_rounds for sample in cpu_samples if sample is not None)
    )
    return TimingSummary(
        wall_ns_per_node_round=Distribution.of(s.wall_ns / node_rounds for s in output.samples),
        cpu_ns_per_node_round=cpu,
        cold_round_ns_per_node=output.cold_round_ns / nodes,
        checksum=output.checksum,
    )


@dataclass(frozen=True)
class MemorySummary:
    peak_rss_mib: float | None
    retained_bytes_per_node: float | None
    alloc_bytes_per_node_round: float | None

    def to_json(self) -> dict[str, Any]:
        return {
            "peak_rss_mib": _rounded(self.peak_rss_mib),
            "retained_bytes_per_node": _rounded(self.retained_bytes_per_node),
            "alloc_bytes_per_node_round": _rounded(self.alloc_bytes_per_node_round),
        }


def _per(value: int | None, denominator: int) -> float | None:
    return None if value is None else value / denominator


def summarise_memory(
    output: MemoryOutput, peak_rss_kib: int | None, nodes: int, measure_rounds: int
) -> MemorySummary:
    return MemorySummary(
        peak_rss_mib=None if peak_rss_kib is None else peak_rss_kib / KIB_PER_MIB,
        retained_bytes_per_node=_per(output.retained_bytes, nodes),
        alloc_bytes_per_node_round=_per(output.allocated_bytes, nodes * measure_rounds),
    )


@dataclass(frozen=True)
class CommSummary:
    wire_format: str
    export_entries_mean: float
    export_max_depth: int | None
    packet_bytes_per_node_mean: float
    delivered_bytes_per_link_mean: float | None
    total_bytes_per_round: float
    anisotropic_ratio: float

    def to_json(self) -> dict[str, Any]:
        return {
            "wire_format": self.wire_format,
            "export_entries_mean": _rounded(self.export_entries_mean),
            "export_max_depth": self.export_max_depth,
            "packet_bytes_per_node_mean": _rounded(self.packet_bytes_per_node_mean),
            "delivered_bytes_per_link_mean": _rounded(self.delivered_bytes_per_link_mean),
            "total_bytes_per_round": self.total_bytes_per_round,
            "anisotropic_ratio": _rounded(self.anisotropic_ratio),
        }


def _check_consistency(output: CommOutput, topology: Topology) -> None:
    if len(output.nodes) != topology.nodes:
        raise RunnerOutputError(
            f"comm output describes {len(output.nodes)} nodes, topology has {topology.nodes} nodes"
        )
    for node, (messages, neighbors) in enumerate(
        zip(output.nodes, topology.neighbors, strict=True)
    ):
        sizes, degree = len(messages.bytes_to), len(neighbors)
        if sizes != degree:
            raise RunnerOutputError(f"node {node}: {sizes} message sizes for {degree} neighbors")
        if messages.broadcastable and len(set(messages.bytes_to)) > 1:
            raise RunnerOutputError(f"node {node}: broadcastable messages with different sizes")


def _transmitted_bytes(messages: NodeMessages) -> int:
    """Bytes a node puts on the air: one broadcast, or one unicast per neighbor."""
    if not messages.bytes_to:
        return 0
    return messages.bytes_to[0] if messages.broadcastable else sum(messages.bytes_to)


def _max_depth(nodes: tuple[NodeMessages, ...]) -> int | None:
    depths = [messages.max_depth for messages in nodes]
    if any(depth is None for depth in depths):
        return None
    return max((depth for depth in depths if depth is not None), default=0)


def summarise_comm(output: CommOutput, topology: Topology) -> CommSummary:
    _check_consistency(output, topology)
    delivered = sum(sum(messages.bytes_to) for messages in output.nodes)
    links = topology.directed_edges
    return CommSummary(
        wire_format=output.wire_format,
        export_entries_mean=statistics.fmean(messages.entries for messages in output.nodes),
        export_max_depth=_max_depth(output.nodes),
        packet_bytes_per_node_mean=statistics.fmean(map(_transmitted_bytes, output.nodes)),
        delivered_bytes_per_link_mean=delivered / links if links else None,
        total_bytes_per_round=float(delivered),
        anisotropic_ratio=sum(not m.broadcastable for m in output.nodes) / topology.nodes,
    )
