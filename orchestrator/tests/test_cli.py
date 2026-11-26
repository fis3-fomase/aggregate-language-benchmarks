"""Command-line interface, exercised end-to-end on a throw-away workspace."""

import json
import shutil
import sys
from pathlib import Path

import pytest

from aggbench.cli import main

TESTS = Path(__file__).resolve().parent
REPOSITORY = TESTS.parents[1]

TARGETS = f"""
[languages.reference]
display_name = "Reference"
calculus = "XC"
version = {{ file = "runners/reference/pyproject.toml", kind = "pep508", key = "reference" }}

[targets."reference/python"]
language = "reference"
runtime = "interpreted"
display_name = "Reference oracle"
command = ["{sys.executable}", "{TESTS / "fakes" / "reference_runner.py"}"]

[targets."reference/missing"]
language = "reference"
runtime = "native-aot"
display_name = "Never built"
command = ["{{BUILD_DIR}}/reference/missing"]
"""

SUITE = """
name = "tiny"
seed = 1
[protocol.timing]
warmup_rounds = 1
measure_rounds = 2
repetitions = 3
[protocol.memory]
warmup_rounds = 1
measure_rounds = 2
[protocol.comm]
warmup_rounds = 2
[[experiments]]
axis = "workloads"
nodes = [8]
degrees = [2]
benchmarks = ["noop", "state_counter", "nbr_min", "gradient", "channel"]
"""


@pytest.fixture
def workspace(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    root = tmp_path / "workspace"
    (root / "suites").mkdir(parents=True)
    (root / "targets.toml").write_text(TARGETS, encoding="utf-8")
    (root / "suites" / "tiny.toml").write_text(SUITE, encoding="utf-8")
    (root / "runners" / "reference").mkdir(parents=True)
    shutil.copy(TESTS / "fakes" / "pyproject.toml", root / "runners" / "reference")
    shutil.copytree(REPOSITORY / "spec" / "conformance", root / "spec" / "conformance")
    (root / "dashboard" / "dist").mkdir(parents=True)
    (root / "dashboard" / "dist" / "index.html").write_text(
        '<script type="application/json" id="aggbench-data">[]</script>', encoding="utf-8"
    )
    monkeypatch.setenv("AGGBENCH_ROOT", str(root))
    return root


def test_targets_lists_status(workspace: Path, capsys: pytest.CaptureFixture[str]) -> None:
    assert main(["targets"]) == 0
    output = capsys.readouterr().out
    assert "reference/python" in output
    assert "ready" in output
    assert "missing executable" in output


def test_verify_passes_with_a_correct_runner(
    workspace: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["verify", "--targets", "reference/python", "--jobs", "8"]) == 0
    assert "56/56 checks passed" in capsys.readouterr().out


def test_verify_fails_with_a_wrong_runner(
    workspace: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_RUNNER_BREAK", "channel")
    assert main(["verify", "--targets", "reference/python", "--jobs", "8"]) == 1
    output = capsys.readouterr().out
    assert "FAIL reference/python kreg_n16_k4_s7/channel" in output
    assert "52/56 checks passed" in output


def test_strict_selection_rejects_unavailable_targets(
    workspace: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["verify", "--strict"]) == 2
    assert "reference/missing" in capsys.readouterr().err


def test_run_writes_records_and_reports(workspace: Path) -> None:
    output = workspace / "results" / "tiny.jsonl"
    assert main(["run", "--suite", "tiny", "--repetitions", "2", "--output", str(output)]) == 0
    records = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
    assert len(records) == 5
    assert records[0]["protocol"]["timing"]["repetitions"] == 2
    assert records[0]["target"]["framework_version"] == "1.0.0"
    report = workspace / "results" / "tiny"
    assert {path.name for path in report.iterdir()} == {
        "summary.csv",
        "summary.md",
        "summary.tex",
        "dashboard.html",
    }


def test_run_restricted_to_some_modes(workspace: Path) -> None:
    output = workspace / "results" / "comm.jsonl"
    args = ["run", "--suite", "tiny", "--modes", "comm", "--output", str(output), "--no-report"]
    assert main(args) == 0
    record = json.loads(output.read_text(encoding="utf-8").splitlines()[0])
    assert record["timing"] is None
    assert record["communication"] is not None
    assert not (workspace / "results" / "comm").exists()


def test_report_from_existing_results(workspace: Path) -> None:
    results = workspace / "results" / "tiny.jsonl"
    main(["run", "--suite", "tiny", "--output", str(results), "--no-report"])
    assert main(["report", str(results), "-o", str(workspace / "out")]) == 0
    assert (workspace / "out" / "summary.md").is_file()


def test_dashboard_bundles_every_results_file(workspace: Path) -> None:
    main(["run", "--suite", "tiny", "--output", str(workspace / "results" / "a.jsonl")])
    assert main(["dashboard"]) == 0
    page = (workspace / "results" / "dashboard" / "index.html").read_text(encoding="utf-8")
    assert '"reference/python"' in page


def test_conformance_check_detects_stale_fixtures(
    workspace: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["conformance", "--check"]) == 0
    (workspace / "spec" / "conformance" / "cases.json").write_text("{}", encoding="utf-8")
    assert main(["conformance", "--check"]) == 1
    assert "cases.json" in capsys.readouterr().err
    assert main(["conformance"]) == 0
    assert main(["conformance", "--check"]) == 0


PROFILES = """
[languages.reference.profiles.plain]
display_name = "Plain"
description = "Every mode applies"
default = true

[languages.reference.profiles.in-memory]
display_name = "In memory"
description = "No wire format"
modes = ["timing", "memory"]
"""


@pytest.fixture
def profiled_workspace(workspace: Path) -> Path:
    targets = workspace / "targets.toml"
    targets.write_text(targets.read_text(encoding="utf-8") + PROFILES, encoding="utf-8")
    return workspace


def test_targets_lists_profiles(
    profiled_workspace: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["targets"]) == 0
    assert "plain (default), in-memory" in capsys.readouterr().out


def test_verify_checks_every_profile(
    profiled_workspace: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("FAKE_RUNNER_BREAK", "channel")
    assert main(["verify", "--targets", "reference/python", "--jobs", "8"]) == 1
    output = capsys.readouterr().out
    assert "FAIL reference/python@in-memory kreg_n16_k4_s7/channel" in output
    assert "104/112 checks passed across 2 configuration(s)" in output


def test_run_measures_the_selected_profiles(profiled_workspace: Path) -> None:
    output = profiled_workspace / "results" / "profiles.jsonl"
    args = ["run", "--suite", "tiny", "--targets", "reference/python", "--no-report"]
    assert main([*args, "--output", str(output)]) == 0
    records = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
    assert len(records) == 10
    assert {r["target"]["profile"]["id"] for r in records} == {"plain", "in-memory"}

    assert main([*args, "--profiles", "default", "--output", str(output)]) == 0
    records = [json.loads(line) for line in output.read_text(encoding="utf-8").splitlines()]
    assert {r["target"]["profile"]["id"] for r in records} == {"plain"}


def test_unknown_profile_is_a_usage_error(
    profiled_workspace: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    args = ["verify", "--targets", "reference/python", "--profiles", "turbo"]
    assert main(args) == 2
    assert "turbo" in capsys.readouterr().err
