"""Declarative registry of ``<language>/<backend>`` targets (``targets.toml``)."""

from __future__ import annotations

import shutil
import tomllib
from collections.abc import Iterable, Mapping
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import Any

from aggbench.runner_output import Mode

ENV_PREFIX = "AGGBENCH_"

RUNTIME_EXECUTABLE_DEFAULTS = {
    "PYTHON_CPYTHON": "python3",
    "PYTHON_FREETHREADED": "python3.14t",
    "MICROPYTHON": "micropython",
    "JAVA": "java",
    "NODE": "node",
    "WASMTIME": "wasmtime",
}


class Calculus(StrEnum):
    FC = "FC"
    HOFC = "HOFC"
    XC = "XC"


class Runtime(StrEnum):
    NATIVE_AOT = "native-aot"
    MANAGED_JIT = "managed-jit"
    WASM = "wasm"
    INTERPRETED = "interpreted"


@dataclass(frozen=True)
class VersionSource:
    """Where the framework version is pinned in the runner's native manifest."""

    file: str
    kind: str
    key: str


@dataclass(frozen=True)
class Language:
    name: str
    display_name: str
    calculus: Calculus
    version_source: VersionSource


@dataclass(frozen=True)
class Availability:
    ready: bool
    reason: str


READY = Availability(ready=True, reason="ready")


@dataclass(frozen=True)
class Target:
    id: str
    language: Language
    runtime: Runtime
    display_name: str
    command: tuple[str, ...]
    memory_command: tuple[str, ...]
    artifacts: tuple[Path, ...]
    timing_includes_serialization: bool

    @property
    def backend(self) -> str:
        return self.id.split("/", 1)[1]

    def command_for(self, mode: Mode) -> tuple[str, ...]:
        return self.memory_command if mode is Mode.MEMORY else self.command

    def availability(self) -> Availability:
        for executable in dict.fromkeys((self.command[0], self.memory_command[0])):
            if shutil.which(executable) is None:
                return Availability(False, f"missing executable {executable}")
        for artifact in self.artifacts:
            if not artifact.exists():
                return Availability(False, f"missing artifact {artifact}")
        return READY


@dataclass(frozen=True)
class Registry:
    languages: Mapping[str, Language]
    targets: Mapping[str, Target]

    def select(
        self, target_ids: Iterable[str] | None = None, languages: Iterable[str] | None = None
    ) -> list[Target]:
        """Targets matching the given ids and languages (all when a filter is ``None``)."""
        wanted_ids = None if target_ids is None else set(target_ids)
        wanted_languages = None if languages is None else set(languages)
        unknown = (wanted_ids or set()) - set(self.targets)
        if unknown:
            raise ValueError(f"unknown target(s): {sorted(unknown)}")
        return [
            target
            for target in self.targets.values()
            if (wanted_ids is None or target.id in wanted_ids)
            and (wanted_languages is None or target.language.name in wanted_languages)
        ]


def placeholders_from_env(root: Path, environ: Mapping[str, str]) -> dict[str, str]:
    """Placeholder values: ``AGGBENCH_<NAME>`` environment overrides or sensible defaults."""
    resolved = {
        "ROOT": str(root),
        "BUILD_DIR": environ.get(f"{ENV_PREFIX}BUILD_DIR", str(root / "build")),
    }
    for name, default in RUNTIME_EXECUTABLE_DEFAULTS.items():
        resolved[name] = environ.get(f"{ENV_PREFIX}{name}", default)
    return resolved


def _expand(tokens: Iterable[str], placeholders: Mapping[str, str]) -> tuple[str, ...]:
    try:
        return tuple(token.format_map(placeholders) for token in tokens)
    except KeyError as missing:
        raise ValueError(f"unknown placeholder {missing} in targets registry") from None


def _language(name: str, entry: Mapping[str, Any]) -> Language:
    return Language(
        name=name,
        display_name=entry["display_name"],
        calculus=Calculus(entry["calculus"]),
        version_source=VersionSource(**entry["version"]),
    )


def _target(
    target_id: str,
    entry: Mapping[str, Any],
    languages: Mapping[str, Language],
    placeholders: Mapping[str, str],
) -> Target:
    if entry["language"] not in languages:
        raise ValueError(f"target {target_id!r} refers to unknown language {entry['language']!r}")
    command = _expand(entry["command"], placeholders)
    return Target(
        id=target_id,
        language=languages[entry["language"]],
        runtime=Runtime(entry["runtime"]),
        display_name=entry["display_name"],
        command=command,
        memory_command=_expand(entry.get("memory_command", entry["command"]), placeholders),
        artifacts=tuple(Path(a) for a in _expand(entry.get("artifacts", ()), placeholders)),
        timing_includes_serialization=entry.get("timing_includes_serialization", False),
    )


def load_registry(path: Path, placeholders: Mapping[str, str]) -> Registry:
    """Parse ``targets.toml`` and expand ``{PLACEHOLDER}`` tokens in commands and artifacts."""
    document = tomllib.loads(path.read_text(encoding="utf-8"))
    languages = {
        name: _language(name, entry) for name, entry in document.get("languages", {}).items()
    }
    targets = {
        target_id: _target(target_id, entry, languages, placeholders)
        for target_id, entry in document.get("targets", {}).items()
    }
    return Registry(languages=languages, targets=targets)
