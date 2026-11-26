"""Declarative registry of ``<language>/<backend>`` targets (``targets.toml``)."""

from __future__ import annotations

import re
import shutil
import tomllib
from collections.abc import Collection, Iterable, Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum
from pathlib import Path
from typing import Any

from aggbench.runner_output import MEASUREMENT_MODES, Mode, measurement_modes

ENV_PREFIX = "AGGBENCH_"
PROFILE_ID = re.compile(r"^[a-z0-9-]+$")
DEFAULT_PROFILES = "default"
"""Profile filter keeping, for each language, its default profile (or no profile at all)."""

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
class Profile:
    """A framework configuration offered by its public API (runner contract, section 1.1)."""

    id: str
    display_name: str
    description: str
    default: bool
    modes: tuple[Mode, ...]
    """Measurement modes that apply to this profile."""


@dataclass(frozen=True)
class Language:
    name: str
    display_name: str
    calculus: Calculus
    version_source: VersionSource
    profiles: tuple[Profile, ...] = ()

    @property
    def default_profile(self) -> Profile | None:
        return next((profile for profile in self.profiles if profile.default), None)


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
class Configuration:
    """A target measured in one profile of its language (no profile if the language has none)."""

    target: Target
    profile: Profile | None = None

    @property
    def id(self) -> str:
        return self.target.id if self.profile is None else f"{self.target.id}@{self.profile.id}"

    @property
    def profile_id(self) -> str | None:
        return None if self.profile is None else self.profile.id

    def applicable(self, modes: Sequence[Mode]) -> tuple[Mode, ...]:
        """The requested measurement modes that apply to the profile."""
        if self.profile is None:
            return tuple(modes)
        return tuple(mode for mode in modes if mode in self.profile.modes)


def _keeps(profile: Profile | None, wanted: Collection[str] | None) -> bool:
    if wanted is None:
        return True
    is_default = profile is None or profile.default
    return (is_default and DEFAULT_PROFILES in wanted) or (
        profile is not None and profile.id in wanted
    )


def configurations(
    targets: Iterable[Target], profiles: Collection[str] | None = None
) -> list[Configuration]:
    """Each target once per profile of its language, keeping only the ``profiles`` named.

    ``None`` keeps every profile; ``DEFAULT_PROFILES`` keeps the default one of each language
    (and the targets of languages without profiles).
    """
    targets = list(targets)
    known = {profile.id for target in targets for profile in target.language.profiles}
    unknown = set(profiles or ()) - known - {DEFAULT_PROFILES}
    if unknown:
        raise ValueError(f"unknown profile(s) for the selected targets: {sorted(unknown)}")
    return [
        Configuration(target, profile)
        for target in targets
        for profile in (target.language.profiles or (None,))
        if _keeps(profile, profiles)
    ]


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


def _profile(language: str, profile_id: str, entry: Mapping[str, Any]) -> Profile:
    if not PROFILE_ID.fullmatch(profile_id):
        raise ValueError(f"invalid profile id {profile_id!r} of language {language!r}")
    modes = entry.get("modes", [mode.value for mode in MEASUREMENT_MODES])
    return Profile(
        id=profile_id,
        display_name=entry["display_name"],
        description=entry["description"],
        default=entry.get("default", False),
        modes=measurement_modes(modes),
    )


def _profiles(language: str, entries: Mapping[str, Any]) -> tuple[Profile, ...]:
    profiles = tuple(_profile(language, key, entry) for key, entry in entries.items())
    defaults = sum(profile.default for profile in profiles)
    if profiles and defaults != 1:
        raise ValueError(f"language {language!r} needs exactly one default profile, not {defaults}")
    return profiles


def _language(name: str, entry: Mapping[str, Any]) -> Language:
    return Language(
        name=name,
        display_name=entry["display_name"],
        calculus=Calculus(entry["calculus"]),
        version_source=VersionSource(**entry["version"]),
        profiles=_profiles(name, entry.get("profiles", {})),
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
