"""Locating the benchmark workspace (repository root) and its well-known files."""

from pathlib import Path

import pytest

from aggbench.workspace import Workspace


def make_workspace(root: Path) -> Path:
    (root / "suites").mkdir(parents=True)
    (root / "targets.toml").write_text("", encoding="utf-8")
    return root


def test_found_by_walking_up_from_a_subdirectory(tmp_path: Path) -> None:
    root = make_workspace(tmp_path / "repo")
    nested = root / "a" / "b"
    nested.mkdir(parents=True)
    assert Workspace.locate(nested, {}).root == root


def test_environment_variable_wins(tmp_path: Path) -> None:
    root = make_workspace(tmp_path / "repo")
    assert Workspace.locate(Path("/"), {"AGGBENCH_ROOT": str(root)}).root == root


def test_missing_workspace_is_an_error(tmp_path: Path) -> None:
    with pytest.raises(FileNotFoundError, match=r"targets\.toml"):
        Workspace.locate(tmp_path, {})


def test_suite_by_name_or_path(tmp_path: Path) -> None:
    workspace = Workspace(make_workspace(tmp_path / "repo"))
    assert workspace.suite_path("smoke") == workspace.root / "suites" / "smoke.toml"
    custom = tmp_path / "custom.toml"
    custom.write_text("", encoding="utf-8")
    assert workspace.suite_path(str(custom)) == custom


def test_well_known_locations(tmp_path: Path) -> None:
    workspace = Workspace(tmp_path)
    assert workspace.conformance_cases == tmp_path / "spec" / "conformance" / "cases.json"
    assert workspace.dashboard_template == tmp_path / "dashboard" / "dist" / "index.html"
    assert workspace.results_dir == tmp_path / "results"
