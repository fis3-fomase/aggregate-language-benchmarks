"""The MicroPython bundle of ``build.sh``, run by the interpreter given with --micropython."""

import json
import subprocess
from pathlib import Path
from typing import Any

import jsonschema
import pytest

from aggbench_phyelds import comm
from aggbench_phyelds.experiment import Rounds
from aggbench_phyelds.profiles import PROFILES
from tests.builders import ROUNDS, command_line, experiment
from tests.fakes import FakeProbes
from tests.spec import CASES, CONFORMANCE_DIR, RUNNER_OUTPUT_SCHEMA, mismatches

BUILD_SCRIPT = Path(__file__).resolve().parents[1] / "build.sh"
HEAP = "heapsize=64m"
MODES = ("verify", "timing", "memory", "comm")
WORKLOADS = [
    ("noop", {}),
    ("state_counter", {}),
    ("nbr_min", {}),
    ("gradient", {}),
    ("channel", {}),
    ("call_depth", {"depth": 5}),
    ("comm_width", {"width": 3}),
    ("domain_branch", {"branches": 3}),
    ("vector_payload", {"payload_len": 4}),
]


@pytest.fixture(scope="module")
def bundle(request: pytest.FixtureRequest, tmp_path_factory: pytest.TempPathFactory) -> list[str]:
    """The command running the freshly built bundle."""
    executable = request.config.getoption("--micropython")
    if executable is None:
        pytest.skip("needs --micropython <executable>")
    out = tmp_path_factory.mktemp("build")
    subprocess.run(["sh", str(BUILD_SCRIPT), str(out)], check=True)
    return [executable, "-X", HEAP, str(out / "micropython" / "main.py")]


def run(bundle: list[str], argv: list[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run([*bundle, *argv], capture_output=True, text=True, check=False)


def document_of(bundle: list[str], argv: list[str]) -> dict[str, Any]:
    completed = run(bundle, argv)
    assert completed.returncode == 0, completed.stderr
    document: dict[str, Any] = json.loads(completed.stdout)
    return document


@pytest.mark.parametrize("profile", PROFILES)
@pytest.mark.parametrize("case", CASES, ids=lambda case: case["id"])
def test_results_match_the_golden_ones(
    bundle: list[str], case: dict[str, Any], profile: str
) -> None:
    argv = command_line(
        "verify",
        case["benchmark"],
        topology=CONFORMANCE_DIR / case["topology"],
        params=json.dumps(case["params"]),
        rounds=Rounds(warmup=0, measure=case["rounds"], repetitions=1),
    )

    document = document_of(bundle, [*argv, "--profile", profile])

    assert not mismatches(document["results"], case["expected"])


@pytest.mark.parametrize("profile", PROFILES)
@pytest.mark.parametrize("mode", MODES)
def test_prints_json_valid_for_the_schema(bundle: list[str], mode: str, profile: str) -> None:
    document = document_of(bundle, [*command_line(mode), "--profile", profile])

    jsonschema.validate(document, json.loads(RUNNER_OUTPUT_SCHEMA.read_text()))


def test_has_no_cpu_clock(bundle: list[str]) -> None:
    document = document_of(bundle, command_line("timing"))

    assert {sample["cpu_ns"] for sample in document["samples"]} == {None}


def test_measures_retained_and_allocated_bytes(bundle: list[str]) -> None:
    document = document_of(bundle, command_line("memory"))

    assert document["retained_bytes"] > 0
    assert document["allocated_bytes"] > 0


@pytest.mark.parametrize("profile", PROFILES)
@pytest.mark.parametrize(("benchmark", "params"), WORKLOADS, ids=[name for name, _ in WORKLOADS])
def test_sends_the_same_messages_as_cpython(
    bundle: list[str], benchmark: str, params: dict[str, int], profile: str
) -> None:
    argv = command_line("comm", benchmark, params=json.dumps(params))

    on_micropython = document_of(bundle, [*argv, "--profile", profile])

    on_cpython = comm.run(
        experiment(benchmark, params=params, rounds=ROUNDS, profile=PROFILES[profile]),
        FakeProbes(),
    )

    assert on_micropython == on_cpython


@pytest.mark.parametrize(
    "argv",
    [
        [*command_line("verify"), "--target-id", "phyelds/micropython"],
        [*command_line("verify"), "--profile", "fast"],
        [*command_line("verify"), "--profile", "debug", "--profile", "debug"],
    ],
)
def test_usage_errors_exit_with_two(bundle: list[str], argv: list[str]) -> None:
    completed = run(bundle, argv)

    assert completed.returncode == 2
    assert completed.stdout == ""
