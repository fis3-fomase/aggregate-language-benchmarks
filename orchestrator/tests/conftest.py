"""Shared fixtures: a target backed by the reference runner in tests/fakes."""

import sys
from pathlib import Path

import pytest

from aggbench.conformance import CaseFixture, load_cases
from aggbench.targets import Calculus, Language, Runtime, Target, VersionSource

TESTS = Path(__file__).resolve().parent
REPOSITORY = TESTS.parents[1]
CONFORMANCE_CASES = REPOSITORY / "spec" / "conformance" / "cases.json"

REFERENCE_LANGUAGE = Language(
    name="reference",
    display_name="Reference",
    calculus=Calculus.XC,
    version_source=VersionSource("orchestrator/tests/fakes/pyproject.toml", "pep508", "reference"),
)


@pytest.fixture
def reference_target() -> Target:
    command = (sys.executable, str(TESTS / "fakes" / "reference_runner.py"))
    return Target(
        id="reference/python",
        language=REFERENCE_LANGUAGE,
        runtime=Runtime.INTERPRETED,
        display_name="Reference oracle",
        command=command,
        memory_command=command,
        artifacts=(),
        timing_includes_serialization=False,
    )


@pytest.fixture(scope="session")
def conformance_cases() -> list[CaseFixture]:
    return load_cases(CONFORMANCE_CASES)
