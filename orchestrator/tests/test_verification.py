"""End-to-end semantic verification of runners against the conformance fixtures."""

from dataclasses import replace

import pytest

from aggbench.conformance import CaseFixture
from aggbench.targets import Target
from aggbench.verification import verify


def test_loads_committed_cases(conformance_cases: list[CaseFixture]) -> None:
    assert len(conformance_cases) == 56
    assert conformance_cases[0].topology_path.is_file()
    assert conformance_cases[0].id == "kreg_n16_k4_s7/noop"


def test_reference_runner_passes_every_case(
    reference_target: Target, conformance_cases: list[CaseFixture]
) -> None:
    outcomes = verify([reference_target], conformance_cases, jobs=8)
    assert len(outcomes) == 56
    assert all(outcome.passed for outcome in outcomes), [o for o in outcomes if not o.passed]


def test_wrong_results_are_reported(
    reference_target: Target,
    conformance_cases: list[CaseFixture],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("FAKE_RUNNER_BREAK", "gradient")
    cases = [case for case in conformance_cases if "line_n10" in case.id]
    failures = [outcome for outcome in verify([reference_target], cases) if not outcome.passed]
    assert [failure.case_id for failure in failures] == ["line_n10_s7/gradient"]
    assert "node 0" in failures[0].detail


def test_runner_crashes_are_reported_as_failures(
    reference_target: Target, conformance_cases: list[CaseFixture]
) -> None:
    broken = replace(reference_target, command=("/nonexistent/runner",))
    outcome = verify([broken], conformance_cases[:1])[0]
    assert not outcome.passed
    assert "cannot start" in outcome.detail
