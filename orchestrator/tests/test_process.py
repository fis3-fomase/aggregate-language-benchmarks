"""Running a runner in an isolated child process."""

import sys
from pathlib import Path

import pytest

from aggbench.benchmarks import Benchmark
from aggbench.process import RunnerError, RunRequest, run_runner
from aggbench.runner_output import Mode

REQUEST = RunRequest(
    topology_path=Path("/data/kreg.json"),
    benchmark=Benchmark.CALL_DEPTH,
    params={"depth": 4},
    warmup_rounds=2,
    measure_rounds=5,
    repetitions=3,
    mode=Mode.TIMING,
)


def python(code: str) -> list[str]:
    return [sys.executable, "-c", code]


def test_request_is_rendered_as_contract_flags() -> None:
    assert REQUEST.argv() == [
        "--topology", "/data/kreg.json",
        "--benchmark", "call_depth",
        "--params", '{"depth":4}',
        "--warmup-rounds", "2",
        "--measure-rounds", "5",
        "--repetitions", "3",
        "--mode", "timing",
    ]  # fmt: skip


def test_parses_the_last_stdout_line_and_measures_peak_rss() -> None:
    result = run_runner(python('print("log line"); print(\'{"mode": "verify"}\')'), REQUEST)
    assert result.document == {"mode": "verify"}
    assert result.peak_rss_kib is not None
    assert result.peak_rss_kib > 0


def test_flags_are_appended_to_the_command() -> None:
    code = "import json, sys; print(json.dumps({'argv': sys.argv[1:]}))"
    result = run_runner(python(code), REQUEST)
    assert result.document["argv"] == REQUEST.argv()


def test_handles_output_larger_than_a_pipe_buffer() -> None:
    code = "import json; print(json.dumps({'nodes': ['x' * 100] * 10_000}))"
    assert len(run_runner(python(code), REQUEST).document["nodes"]) == 10_000


def test_failure_reports_exit_code_and_stderr_tail() -> None:
    code = "import sys; sys.stderr.write('boom: unknown benchmark'); sys.exit(2)"
    with pytest.raises(RunnerError, match=r"exit code 2.*boom: unknown benchmark"):
        run_runner(python(code), REQUEST)


def test_empty_output_is_an_error() -> None:
    with pytest.raises(RunnerError, match="no output"):
        run_runner(python("pass"), REQUEST)


def test_invalid_json_is_an_error() -> None:
    with pytest.raises(RunnerError, match="invalid JSON"):
        run_runner(python("print('{not json')"), REQUEST)


def test_timeout_kills_the_runner() -> None:
    with pytest.raises(RunnerError, match="timed out"):
        run_runner(python("import time; time.sleep(10)"), REQUEST, timeout_s=0.3)


def test_missing_executable_is_an_error() -> None:
    with pytest.raises(RunnerError, match="cannot start"):
        run_runner(["/nonexistent/runner"], REQUEST)
