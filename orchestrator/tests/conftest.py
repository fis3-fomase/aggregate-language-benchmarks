"""Shared fixtures: a target backed by the reference runner in tests/fakes."""

import sys
from dataclasses import replace
from pathlib import Path

import pytest

from aggbench.conformance import CaseFixture, load_cases
from aggbench.targets import Configuration, Runtime, Target
from tests.reference import IN_MEMORY, PLAIN, REFERENCE_LANGUAGE

TESTS = Path(__file__).resolve().parent
REPOSITORY = TESTS.parents[1]
CONFORMANCE_CASES = REPOSITORY / "spec" / "conformance" / "cases.json"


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


@pytest.fixture
def reference_configuration(reference_target: Target) -> Configuration:
    return Configuration(reference_target)


@pytest.fixture
def profiled_target(reference_target: Target) -> Target:
    """The reference runner, for a language with the profiles ``plain`` and ``in-memory``."""
    language = replace(REFERENCE_LANGUAGE, profiles=(PLAIN, IN_MEMORY))
    return replace(reference_target, language=language)


@pytest.fixture(scope="session")
def conformance_cases() -> list[CaseFixture]:
    return load_cases(CONFORMANCE_CASES)
