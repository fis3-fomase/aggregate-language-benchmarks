import json
import subprocess
import sys
import tracemalloc
from collections.abc import Iterator
from typing import Any

import jsonschema
import pytest

from aggbench_phyelds.app import main
from aggbench_phyelds.profiles import PROFILES
from tests.builders import command_line
from tests.spec import RUNNER_OUTPUT_SCHEMA

MODES = ("verify", "timing", "memory", "comm")


@pytest.fixture(autouse=True)
def stop_heap_tracking() -> Iterator[None]:
    yield
    tracemalloc.stop()


def run(argv: list[str], capsys: pytest.CaptureFixture[str]) -> tuple[int, str, str]:
    status = main(argv)
    captured = capsys.readouterr()
    return status, captured.out, captured.err


@pytest.mark.parametrize("profile", PROFILES)
@pytest.mark.parametrize("mode", MODES)
def test_prints_one_json_line_valid_for_the_schema(
    mode: str, profile: str, capsys: pytest.CaptureFixture[str]
) -> None:
    status, out, _ = run([*command_line(mode), "--profile", profile], capsys)

    assert status == 0
    lines = out.splitlines()
    assert len(lines) == 1
    document: dict[str, Any] = json.loads(lines[0])
    jsonschema.validate(document, json.loads(RUNNER_OUTPUT_SCHEMA.read_text()))
    assert document["mode"] == mode


@pytest.mark.parametrize(
    ("benchmark", "params"),
    [("vector_payload", '{"payload_len": 64}'), ("call_depth", '{"depth": 16}')],
)
def test_comm_describes_parametric_workloads(
    benchmark: str, params: str, capsys: pytest.CaptureFixture[str]
) -> None:
    status, out, _ = run(command_line("comm", benchmark, params=params), capsys)

    assert status == 0
    assert all(node["broadcastable"] for node in json.loads(out)["nodes"])


@pytest.mark.parametrize(
    ("profile", "wire_format"),
    [([], "phyelds-binary-compact"), (["--profile", "debug"], "phyelds-binary-debug")],
)
def test_comm_serializes_with_the_paths_of_the_profile(
    profile: list[str], wire_format: str, capsys: pytest.CaptureFixture[str]
) -> None:
    status, out, _ = run([*command_line("comm"), *profile], capsys)

    assert status == 0
    assert json.loads(out)["wire_format"] == wire_format


@pytest.mark.parametrize(
    "argv",
    [
        [*command_line("verify"), "--target-id", "phyelds/cpython"],
        command_line("verify", benchmark="fibonacci"),
        command_line("profile"),
        command_line("verify", params="{depth}"),
        [*command_line("verify"), "--profile", "fast"],
        [*command_line("verify"), "--profile", "debug", "--profile", "debug"],
    ],
)
def test_usage_errors_exit_with_two_and_print_nothing(
    argv: list[str], capsys: pytest.CaptureFixture[str]
) -> None:
    status, out, err = run(argv, capsys)

    assert status == 2
    assert out == ""
    assert "usage:" in err


def test_runs_as_a_module() -> None:
    completed = subprocess.run(
        [sys.executable, "-m", "aggbench_phyelds", *command_line("verify")],
        capture_output=True,
        text=True,
        check=False,
    )

    assert completed.returncode == 0
    assert len(json.loads(completed.stdout)["results"]) == 16


def test_other_failures_exit_with_one() -> None:
    argv = command_line("verify")
    argv[argv.index("--topology") + 1] = "missing.json"

    completed = subprocess.run(
        [sys.executable, "-m", "aggbench_phyelds", *argv],
        capture_output=True,
        text=True,
        check=False,
    )

    assert completed.returncode == 1
    assert completed.stdout == ""
