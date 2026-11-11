"""Normalisation of raw runner outputs into comparable per-node metrics."""

import pytest

from aggbench.runner_output import (
    CommOutput,
    MemoryOutput,
    NodeMessages,
    RunnerOutputError,
    TimingOutput,
    TimingSample,
)
from aggbench.stats import Distribution
from aggbench.summaries import summarise_comm, summarise_memory, summarise_timing
from aggbench.topology import k_regular, line

LINE = line(nodes=3, seed=1)  # degrees 1, 2, 1 -> 4 directed links


class TestTiming:
    output = TimingOutput(
        cold_round_ns=3_000,
        samples=(TimingSample(6_000, 5_400), TimingSample(12_000, 10_800)),
        checksum=7.0,
    )

    def test_normalises_per_node_round(self) -> None:
        summary = summarise_timing(self.output, nodes=3, measure_rounds=10)
        assert summary.wall_ns_per_node_round == Distribution.of([200.0, 400.0])
        assert summary.cpu_ns_per_node_round == Distribution.of([180.0, 360.0])
        assert summary.cold_round_ns_per_node == 1_000.0
        assert summary.node_rounds_per_second == pytest.approx(1e9 / 300.0)

    def test_cpu_is_missing_when_any_sample_lacks_it(self) -> None:
        output = TimingOutput(1, (TimingSample(10, 9), TimingSample(10, None)), 0.0)
        assert summarise_timing(output, nodes=1, measure_rounds=1).cpu_ns_per_node_round is None

    def test_json_document(self) -> None:
        document = summarise_timing(self.output, nodes=3, measure_rounds=10).to_json()
        assert document["wall_ns_per_node_round"]["median"] == 300.0
        assert document["cold_round_ns_per_node"] == 1_000.0
        assert document["checksum"] == 7.0


class TestMemory:
    def test_normalises_per_node_and_per_node_round(self) -> None:
        summary = summarise_memory(
            MemoryOutput(retained_bytes=3_000, allocated_bytes=6_000),
            peak_rss_kib=2_048,
            nodes=3,
            measure_rounds=10,
        )
        assert summary.peak_rss_mib == 2.0
        assert summary.retained_bytes_per_node == 1_000.0
        assert summary.alloc_bytes_per_node_round == 200.0

    def test_keeps_unmeasurable_values_missing(self) -> None:
        summary = summarise_memory(MemoryOutput(None, None), None, nodes=3, measure_rounds=10)
        assert summary.to_json() == {
            "peak_rss_mib": None,
            "retained_bytes_per_node": None,
            "alloc_bytes_per_node_round": None,
        }


def broadcast(entries: int, size: int, degree: int, depth: int | None = 1) -> NodeMessages:
    return NodeMessages(entries, depth, (size,) * degree, broadcastable=True)


class TestCommunication:
    def test_broadcast_messages_count_once_per_node(self) -> None:
        output = CommOutput(
            "x-y", (broadcast(2, 10, 1), broadcast(2, 10, 2), broadcast(4, 16, 1, depth=3))
        )
        summary = summarise_comm(output, LINE)
        assert summary.export_entries_mean == pytest.approx(8 / 3)
        assert summary.export_max_depth == 3
        assert summary.packet_bytes_per_node_mean == pytest.approx(12.0)
        assert summary.total_bytes_per_round == 46.0
        assert summary.delivered_bytes_per_link_mean == 11.5
        assert summary.anisotropic_ratio == 0.0

    def test_unicast_messages_add_up(self) -> None:
        unicast = NodeMessages(2, 1, (10, 12), broadcastable=False)
        output = CommOutput("x-y", (broadcast(2, 10, 1), unicast, broadcast(2, 10, 1)))
        summary = summarise_comm(output, LINE)
        assert summary.packet_bytes_per_node_mean == pytest.approx(42 / 3)
        assert summary.anisotropic_ratio == pytest.approx(1 / 3)

    def test_unobservable_depth_stays_missing(self) -> None:
        output = CommOutput(
            "x-y", (broadcast(1, 8, 1, None), broadcast(1, 8, 2, None), broadcast(1, 8, 1, None))
        )
        assert summarise_comm(output, LINE).export_max_depth is None

    def test_isolated_nodes_send_nothing(self) -> None:
        isolated = k_regular(nodes=2, degree=0, seed=1)
        output = CommOutput("x-y", (broadcast(0, 0, 0, 0), broadcast(0, 0, 0, 0)))
        summary = summarise_comm(output, isolated)
        assert summary.packet_bytes_per_node_mean == 0.0
        assert summary.delivered_bytes_per_link_mean is None

    def test_rejects_wrong_number_of_nodes(self) -> None:
        with pytest.raises(RunnerOutputError, match="3 nodes"):
            summarise_comm(CommOutput("x-y", (broadcast(1, 8, 1),)), LINE)

    def test_rejects_sizes_not_matching_the_degree(self) -> None:
        output = CommOutput("x-y", (broadcast(1, 8, 1), broadcast(1, 8, 1), broadcast(1, 8, 1)))
        with pytest.raises(RunnerOutputError, match="node 1"):
            summarise_comm(output, LINE)

    def test_rejects_broadcast_with_different_sizes(self) -> None:
        inconsistent = NodeMessages(1, 1, (8, 9), broadcastable=True)
        output = CommOutput("x-y", (broadcast(1, 8, 1), inconsistent, broadcast(1, 8, 1)))
        with pytest.raises(RunnerOutputError, match="broadcastable"):
            summarise_comm(output, LINE)
