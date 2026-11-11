"""Run one runner invocation in a fresh child process.

Each measurement runs in its own process so that modes cannot pollute each other (e.g.
allocation tracking slowing down timing), and so that the kernel can report the child's
peak resident set size, uniformly for every runtime.
"""

from __future__ import annotations

import json
import os
import subprocess
import tempfile
from collections.abc import Mapping, Sequence
from concurrent.futures import ThreadPoolExecutor
from concurrent.futures import TimeoutError as FutureTimeout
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

    def argv(self) -> list[str]:
        return [
            "--topology", str(self.topology_path),
            "--benchmark", self.benchmark.value,
            "--params", json.dumps(dict(self.params), separators=(",", ":")),
            "--warmup-rounds", str(self.warmup_rounds),
            "--measure-rounds", str(self.measure_rounds),
            "--repetitions", str(self.repetitions),
            "--mode", self.mode.value,
        ]  # fmt: skip


@dataclass(frozen=True)
class ProcessResult:
    document: dict[str, Any]
    peak_rss_kib: int | None


def _wait(process: subprocess.Popen[bytes], timeout_s: float) -> tuple[int, int]:
    """Reap ``process`` with ``wait4`` and return ``(exit code, peak RSS in KiB)``."""
    with ThreadPoolExecutor(max_workers=1) as pool:
        waiting = pool.submit(os.wait4, process.pid, 0)
        try:
            _, status, usage = waiting.result(timeout=timeout_s)
        except FutureTimeout:
            process.kill()
            waiting.result()
            process.returncode = -1
            raise RunnerError(f"timed out after {timeout_s:g} s") from None
    process.returncode = os.waitstatus_to_exitcode(status)
    return process.returncode, usage.ru_maxrss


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
) -> ProcessResult:
    """Execute ``command`` with the contract flags of ``request`` and parse its output."""
    with tempfile.TemporaryFile() as stdout, tempfile.TemporaryFile() as stderr:
        try:
            process = subprocess.Popen([*command, *request.argv()], stdout=stdout, stderr=stderr)
        except OSError as error:
            raise RunnerError(f"cannot start {command[0]}: {error}") from None
        exit_code, peak_rss_kib = _wait(process, timeout_s)
        if exit_code != 0:
            tail = _read(stderr).strip()[-STDERR_TAIL_CHARS:]
            raise RunnerError(f"exit code {exit_code}: {tail}")
        return ProcessResult(_last_json_line(_read(stdout)), peak_rss_kib or None)
