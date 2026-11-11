"""Read framework versions from the runners' native manifests.

The manifests (``pyproject.toml``, ``Cargo.toml``, Gradle version catalogs, ``build.sbt``,
``CMakeLists.txt``) are the single source of truth: Renovate updates them natively and
the results report whatever they pin.
"""

from __future__ import annotations

import re
import tomllib
from collections.abc import Callable
from pathlib import Path
from typing import Any

from aggbench.targets import VersionSource

Extractor = Callable[[str, str], str | None]


def _toml(text: str) -> dict[str, Any]:
    return tomllib.loads(text)


def _pep508(text: str, package: str) -> str | None:
    pattern = re.compile(rf"^{re.escape(package)}\s*==\s*(\S+)$")
    for requirement in _toml(text).get("project", {}).get("dependencies", []):
        if match := pattern.match(requirement):
            return match.group(1)
    return None


def _cargo(text: str, crate: str) -> str | None:
    dependency = _toml(text).get("dependencies", {}).get(crate)
    return dependency.get("version") if isinstance(dependency, dict) else dependency


def _gradle_catalog(text: str, key: str) -> str | None:
    version = _toml(text).get("versions", {}).get(key)
    return version if isinstance(version, str) else None


def _regex(pattern: str) -> Extractor:
    def extract(text: str, key: str) -> str | None:
        match = re.search(pattern.format(key=re.escape(key)), text, flags=re.MULTILINE)
        return match.group(1) if match else None

    return extract


_EXTRACTORS: dict[str, Extractor] = {
    "pep508": _pep508,
    "cargo": _cargo,
    "gradle-catalog": _gradle_catalog,
    "sbt-val": _regex(r'^\s*val\s+{key}\s*=\s*"([^"]+)"'),
    "cmake-var": _regex(r'set\(\s*{key}\s+"?([^")\s]+)"?\s*\)'),
}


def framework_version(root: Path, source: VersionSource) -> str:
    """Version pinned for ``source.key`` in the manifest ``root / source.file``."""
    if source.kind not in _EXTRACTORS:
        raise ValueError(f"unknown version source kind {source.kind!r}")
    text = (root / source.file).read_text(encoding="utf-8")
    version = _EXTRACTORS[source.kind](text, source.key)
    if version is None:
        raise ValueError(f"{source.key!r} not found in {source.file}")
    return version
