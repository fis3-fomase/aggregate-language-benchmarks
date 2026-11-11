from pathlib import Path

import pytest

from tests.spec import TOPOLOGY_16


@pytest.fixture
def topology_path() -> Path:
    return TOPOLOGY_16
