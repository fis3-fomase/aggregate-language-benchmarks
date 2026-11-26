"""CSV, Markdown and LaTeX reports built from measurement records."""

import csv
import json
from pathlib import Path

import pytest

from aggbench.report.flatten import flatten
from aggbench.report.loading import load_records
from aggbench.report.tables import resource_rows, workload_rows
from aggbench.report.writers import write_csv, write_latex, write_markdown
from tests.report_fixtures import record, workload_records


class TestLoading:
    def test_reads_json_lines_from_several_files(self, tmp_path: Path) -> None:
        first, second = tmp_path / "a.jsonl", tmp_path / "b.jsonl"
        first.write_text(json.dumps(record("fcpp/cpp-gcc", "noop", 1.0)) + "\n\n", "utf-8")
        second.write_text(json.dumps(record("yaair/rust-native", "noop", 2.0)) + "\n", "utf-8")
        assert [r["target"]["id"] for r in load_records([first, second])] == [
            "fcpp/cpp-gcc",
            "yaair/rust-native",
        ]

    def test_reads_records_older_than_profiles(self, tmp_path: Path) -> None:
        legacy = record("fcpp/cpp-gcc", "noop", 1.0)
        legacy["schema_version"] = 2
        del legacy["target"]["profile"]
        path = tmp_path / "v2.jsonl"
        path.write_text(json.dumps(legacy) + "\n", "utf-8")
        (loaded,) = load_records([path])
        assert flatten(loaded)["profile"] is None
        assert workload_rows([loaded])[0].configuration_id == "fcpp/cpp-gcc"

    def test_rejects_other_schema_versions(self, tmp_path: Path) -> None:
        legacy = tmp_path / "legacy.jsonl"
        legacy.write_text(json.dumps({"schema_version": 1}) + "\n", "utf-8")
        with pytest.raises(ValueError, match="schema_version 1"):
            load_records([legacy])


class TestFlatten:
    def test_extracts_key_metrics(self) -> None:
        row = flatten(record("fcpp/cpp-gcc", "call_depth", 50.0, params={"depth": 4}))
        assert row["target_id"] == "fcpp/cpp-gcc"
        assert row["profile"] is None
        assert row["params"] == '{"depth": 4}'
        assert row["wall_ns_median"] == 50.0
        assert row["cpu_ns_median"] is None
        assert row["packet_bytes_per_node_mean"] == 28.0

    def test_names_the_profile(self) -> None:
        row = flatten(record("collektive/jvm", "noop", 1.0, profile="low-memory-fast"))
        assert row["target_id"] == "collektive/jvm"
        assert row["profile"] == "low-memory-fast"

    def test_missing_modes_become_empty_values(self) -> None:
        row = flatten(record("fcpp/cpp-gcc", "noop", None, errors={"timing": "boom"}))
        assert row["wall_ns_median"] is None
        assert row["errors"] == "timing: boom"


class TestWorkloadTable:
    def test_ranks_targets_by_geometric_mean(self) -> None:
        records = workload_records("slow/b", 10.0) + workload_records("fast/a", 1.0)
        rows = workload_rows(records)
        assert [row.configuration_id for row in rows] == ["fast/a", "slow/b"]
        assert rows[1].relative == pytest.approx(10.0)
        assert rows[0].medians["gradient"] == 4.0

    def test_targets_with_missing_workloads_go_last(self) -> None:
        incomplete = workload_records("gap/c", 0.1)[:-1]
        rows = workload_rows(incomplete + workload_records("fast/a", 1.0))
        assert [row.configuration_id for row in rows] == ["fast/a", "gap/c"]
        assert rows[1].geomean is None
        assert rows[1].medians["channel"] is None

    def test_ranks_each_profile_separately(self) -> None:
        records = workload_records("collektive/jvm", 2.0, "simulation") + workload_records(
            "collektive/jvm", 1.0, "low-memory-fast"
        )
        assert [row.configuration_id for row in workload_rows(records)] == [
            "collektive/jvm@low-memory-fast",
            "collektive/jvm@simulation",
        ]

    def test_only_the_workloads_axis_is_used(self) -> None:
        records = [record("fcpp/cpp-gcc", "gradient", 1.0, axis="network_nodes")]
        assert workload_rows(records) == []


def test_resource_rows_describe_gradient() -> None:
    rows = resource_rows(workload_records("fast/a", 1.0))
    assert len(rows) == 1
    assert rows[0].peak_rss_mib == 4.0
    assert rows[0].wire_format == "x-bin"


class TestWriters:
    records = workload_records("fast/a", 1.0) + workload_records("slow_x/b", 3.0)

    def test_csv_has_one_row_per_record(self, tmp_path: Path) -> None:
        path = write_csv(self.records, tmp_path / "summary.csv")
        with path.open(encoding="utf-8") as handle:
            rows = list(csv.DictReader(handle))
        assert len(rows) == 10
        assert rows[0]["benchmark"] == "noop"

    def test_markdown_contains_ranking_and_resources(self, tmp_path: Path) -> None:
        text = write_markdown(self.records, tmp_path / "summary.md").read_text("utf-8")
        assert "| `fast/a` |" in text
        assert "3.00x" in text
        assert "x-bin" in text

    def test_latex_escapes_identifiers(self, tmp_path: Path) -> None:
        text = write_latex(self.records, tmp_path / "summary.tex").read_text("utf-8")
        assert r"\texttt{slow\_x/b}" in text
        assert r"\toprule" in text
        assert r"\bottomrule" in text
