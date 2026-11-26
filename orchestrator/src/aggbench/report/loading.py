"""Read measurement records from JSON-lines files."""

from __future__ import annotations

import json
from collections.abc import Iterable
from pathlib import Path
from typing import Any

from aggbench.records import SCHEMA_VERSION

Record = dict[str, Any]
READABLE_SCHEMA_VERSIONS = (2, SCHEMA_VERSION)
"""Schema 2 differs only by the missing ``target.profile``: it predates performance profiles."""


def _parse(line: str, origin: Path) -> Record:
    record: Record = json.loads(line)
    version = record.get("schema_version")
    if version not in READABLE_SCHEMA_VERSIONS:
        raise ValueError(f"{origin}: unsupported schema_version {version}")
    return record


def load_records(paths: Iterable[Path]) -> list[Record]:
    return [
        _parse(line, path)
        for path in paths
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]
