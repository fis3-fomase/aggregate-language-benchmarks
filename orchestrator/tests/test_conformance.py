"""Golden conformance fixtures shared by every runner's unit tests."""

import json
import math
from pathlib import Path

from aggbench.benchmarks import Benchmark
from aggbench.conformance import (
    ConformanceCase,
    conformance_cases,
    results_match,
    stale_fixtures,
    write_fixtures,
)
from aggbench.topology import line

FIXTURES = Path(__file__).resolve().parents[2] / "spec" / "conformance"


def test_case_identifier_includes_parameters() -> None:
    case = ConformanceCase(line(nodes=3, seed=1), Benchmark.CALL_DEPTH, {"depth": 5}, rounds=2)
    assert case.id == "line_n3_s1/call_depth[depth=5]"


def test_unreachable_values_are_encoded_as_null() -> None:
    case = ConformanceCase(line(nodes=3, seed=1), Benchmark.GRADIENT, {}, rounds=1)
    assert case.expected() == [0.0, None, None]


def test_cases_cover_every_benchmark_on_every_topology() -> None:
    cases = conformance_cases()
    topologies = {case.topology.id for case in cases}
    for topology_id in topologies:
        covered = {case.benchmark for case in cases if case.topology.id == topology_id}
        assert covered == set(Benchmark)


def test_cases_include_isolated_nodes() -> None:
    assert any(case.topology.directed_edges == 0 for case in conformance_cases())


def test_committed_fixtures_match_the_oracle() -> None:
    assert stale_fixtures(conformance_cases(), FIXTURES) == [], "run `aggbench conformance`"


def test_stale_fixtures_lists_missing_and_changed_files(tmp_path: Path) -> None:
    cases = conformance_cases()
    write_fixtures(cases, tmp_path)
    (tmp_path / "cases.json").write_text("{}", encoding="utf-8")
    (tmp_path / cases[0].topology_path).unlink()
    assert sorted(stale_fixtures(cases, tmp_path)) == sorted(["cases.json", cases[0].topology_path])


def test_cases_document_references_existing_topologies(tmp_path: Path) -> None:
    write_fixtures(conformance_cases(), tmp_path)
    document = json.loads((tmp_path / "cases.json").read_text(encoding="utf-8"))
    for case in document["cases"]:
        assert (tmp_path / case["topology"]).is_file()


class TestResultsMatch:
    def test_accepts_equal_values(self) -> None:
        assert results_match([1.0, None], [1.0, None]) == (True, "ok")

    def test_accepts_rounding_noise(self) -> None:
        assert results_match([0.3], [0.1 + 0.2])[0]

    def test_rejects_different_lengths(self) -> None:
        ok, detail = results_match([1.0], [1.0, 2.0])
        assert not ok
        assert "length" in detail

    def test_rejects_finite_where_unreachable_expected(self) -> None:
        ok, detail = results_match([None], [1e300])
        assert not ok
        assert "node 0" in detail

    def test_rejects_wrong_value(self) -> None:
        assert not results_match([1.0], [1.5])[0]

    def test_rejects_nan(self) -> None:
        assert not results_match([1.0], [math.nan])[0]
