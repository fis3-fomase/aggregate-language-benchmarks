"""Provenance of the machine and source revision that produced a measurement."""

from __future__ import annotations

import os
import platform
import subprocess
from collections.abc import Mapping
from pathlib import Path
from typing import Any

CPUINFO = Path("/proc/cpuinfo")
CONTAINER_MARKERS = (Path("/.dockerenv"), Path("/run/.containerenv"))
BYTES_PER_GIB = 1024**3
COMMIT_ENV = "AGGBENCH_COMMIT"
"""Revision of the sources, for images built without git metadata."""


def cpu_model(cpuinfo: str) -> str:
    for line in cpuinfo.splitlines():
        key, _, value = line.partition(":")
        if key.strip() == "model name":
            return value.strip()
    return "unknown"


def _git_commit(root: Path) -> str:
    try:
        described = subprocess.run(
            ["git", "describe", "--always", "--dirty"],
            cwd=root,
            capture_output=True,
            text=True,
            check=True,
        )
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    return described.stdout.strip() or "unknown"


def _memory_gib() -> float | None:
    try:
        return round(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / BYTES_PER_GIB, 2)
    except (ValueError, OSError):
        return None


def host_environment(root: Path, environ: Mapping[str, str]) -> dict[str, Any]:
    cpuinfo = CPUINFO.read_text(encoding="utf-8", errors="ignore") if CPUINFO.is_file() else ""
    return {
        "cpu": cpu_model(cpuinfo) if cpuinfo else platform.processor() or "unknown",
        "cpus_logical": os.cpu_count(),
        "cpu_affinity": sorted(os.sched_getaffinity(0)),
        "memory_gib": _memory_gib(),
        "os": platform.platform(),
        "arch": platform.machine(),
        "commit": environ.get(COMMIT_ENV) or _git_commit(root),
        "in_container": any(marker.exists() for marker in CONTAINER_MARKERS),
    }
