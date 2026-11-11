from pathlib import Path

import pytest

CONFORMANCE_DIR = Path(__file__).resolve().parents[3] / "spec" / "conformance"


@pytest.fixture
def topology_path() -> Path:
    return CONFORMANCE_DIR / "topologies" / "kreg_n16_k4_s7.json"
