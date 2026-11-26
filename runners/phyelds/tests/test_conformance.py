"""Golden per-node results of ``spec/conformance/cases.json``, one test per case and profile."""

from typing import Any

import pytest

from aggbench_phyelds import verify
from aggbench_phyelds.experiment import Rounds
from aggbench_phyelds.profiles import PROFILES
from tests.builders import experiment
from tests.fakes import FakeProbes
from tests.spec import CASES, CONFORMANCE_DIR, mismatches


@pytest.mark.parametrize("profile", PROFILES)
@pytest.mark.parametrize("case", CASES, ids=lambda case: case["id"])
def test_results_match_the_golden_ones(case: dict[str, Any], profile: str) -> None:
    conformance = experiment(
        case["benchmark"],
        topology=CONFORMANCE_DIR / case["topology"],
        params=case["params"],
        rounds=Rounds(warmup=0, measure=case["rounds"], repetitions=1),
        profile=PROFILES[profile],
    )

    document = verify.run(conformance, FakeProbes())

    assert not mismatches(document["results"], case["expected"])
