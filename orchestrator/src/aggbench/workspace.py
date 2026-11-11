"""Well-known locations inside the benchmark repository."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

ROOT_ENV = "AGGBENCH_ROOT"
MARKER = "targets.toml"


@dataclass(frozen=True)
class Workspace:
    root: Path

    @classmethod
    def locate(cls, start: Path, environ: Mapping[str, str]) -> Workspace:
        """``$AGGBENCH_ROOT``, or the closest ancestor of ``start`` holding ``targets.toml``."""
        if ROOT_ENV in environ:
            return cls(Path(environ[ROOT_ENV]))
        for candidate in (start, *start.parents):
            if (candidate / MARKER).is_file():
                return cls(candidate)
        raise FileNotFoundError(f"no {MARKER} in {start} or its parents; set {ROOT_ENV}")

    @property
    def targets_file(self) -> Path:
        return self.root / MARKER

    @property
    def conformance_cases(self) -> Path:
        return self.root / "spec" / "conformance" / "cases.json"

    @property
    def dashboard_template(self) -> Path:
        return self.root / "dashboard" / "dist" / "index.html"

    @property
    def results_dir(self) -> Path:
        return self.root / "results"

    def suite_path(self, name_or_path: str) -> Path:
        candidate = Path(name_or_path)
        return candidate if candidate.is_file() else self.root / "suites" / f"{name_or_path}.toml"
