"""Run one runner invocation in a fresh child process.

Each measurement runs in its own process so that modes cannot pollute each other (e.g.
allocation tracking slowing down timing). Output goes to temporary files rather than
pipes, so that large outputs (comm mode on big networks) can never block the child.
"""

from __future__ import annotations

import json
import subprocess
import tempfile
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path
from typing import IO, Any

from aggbench.benchmarks import Benchmark
from aggbench.runner_output import Mode

DEFAULT_TIMEOUT_S = 600.0
STDERR_TAIL_CHARS = 1500


class RunnerError(RuntimeError):
    """The runner could not be started, failed, timed out, or printed no valid JSON."""


@dataclass(frozen=True)
class RunRequest:
    topology_path: Path
    benchmark: Benchmark
    params: Mapping[str, int] = field(hash=False)
    warmup_rounds: int
    measure_rounds: int
    repetitions: int
    mode: Mode
    profile: str | None = None

    def argv(self) -> list[str]:
        profile = [] if self.profile is None else ["--profile", self.profile]
        return [
            "--topology", str(self.topology_path),
            "--benchmark", self.benchmark.value,
            "--params", json.dumps(dict(self.params), separators=(",", ":")),
            "--warmup-rounds", str(self.warmup_rounds),
            "--measure-rounds", str(self.measure_rounds),
            "--repetitions", str(self.repetitions),
            "--mode", self.mode.value,
            *profile,
        ]  # fmt: skip


def _read(stream: IO[bytes]) -> str:
    stream.seek(0)
    return stream.read().decode("utf-8", errors="replace")


def _last_json_line(stdout: str) -> dict[str, Any]:
    lines = [line for line in stdout.splitlines() if line.strip()]
    if not lines:
        raise RunnerError("runner printed no output")
    try:
        document = json.loads(lines[-1])
    except json.JSONDecodeError as error:
        raise RunnerError(f"invalid JSON on the last stdout line: {error}") from None
    if not isinstance(document, dict):
        raise RunnerError("the last stdout line is not a JSON object")
    return document


def run_runner(
    command: Sequence[str], request: RunRequest, timeout_s: float = DEFAULT_TIMEOUT_S
) -> dict[str, Any]:
    """Execute ``command`` with the contract flags of ``request`` and parse its output."""
    with tempfile.TemporaryFile() as stdout, tempfile.TemporaryFile() as stderr:
        try:
            process = subprocess.Popen([*command, *request.argv()], stdout=stdout, stderr=stderr)
        except OSError as error:
            raise RunnerError(f"cannot start {command[0]}: {error}") from None
        try:
            exit_code = process.wait(timeout=timeout_s)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
            raise RunnerError(f"timed out after {timeout_s:g} s") from None
        if exit_code != 0:
            tail = _read(stderr).strip()[-STDERR_TAIL_CHARS:]
            raise RunnerError(f"exit code {exit_code}: {tail}")
        return _last_json_line(_read(stdout))
