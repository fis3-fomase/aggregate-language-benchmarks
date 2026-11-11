from pathlib import Path

import pytest

from tests.spec import TOPOLOGY_16


def pytest_addoption(parser: pytest.Parser) -> None:
    parser.addoption(
        "--micropython",
        metavar="EXECUTABLE",
        help="MicroPython unix port: also build the bundle and run its tests",
    )


@pytest.fixture
def topology_path() -> Path:
    return TOPOLOGY_16
