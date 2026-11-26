"""Replay the conformance fixtures through each target's command line."""

from __future__ import annotations

import itertools
from collections.abc import Sequence
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass

from aggbench.conformance import CaseFixture, results_match
from aggbench.process import RunnerError, RunRequest, run_runner
from aggbench.runner_output import Mode, RunnerOutputError, parse_output
from aggbench.targets import Configuration

VERIFY_TIMEOUT_S = 120.0


@dataclass(frozen=True)
class VerificationOutcome:
    configuration_id: str
    case_id: str
    passed: bool
    detail: str


def _request(case: CaseFixture, profile: str | None) -> RunRequest:
    return RunRequest(
        topology_path=case.topology_path,
        benchmark=case.benchmark,
        params=case.params,
        warmup_rounds=0,
        measure_rounds=case.rounds,
        repetitions=1,
        mode=Mode.VERIFY,
        profile=profile,
    )


def verify_case(configuration: Configuration, case: CaseFixture) -> VerificationOutcome:
    """Run one case on one configuration and compare its results with the golden values."""
    command = configuration.target.command_for(Mode.VERIFY)
    try:
        document = run_runner(command, _request(case, configuration.profile_id), VERIFY_TIMEOUT_S)
        output = parse_output(Mode.VERIFY, document)
        passed, detail = results_match(case.expected, output.results)
    except (RunnerError, RunnerOutputError) as error:
        passed, detail = False, str(error)
    return VerificationOutcome(configuration.id, case.id, passed, detail)


def verify(
    configurations: Sequence[Configuration], cases: Sequence[CaseFixture], jobs: int = 1
) -> list[VerificationOutcome]:
    """Outcomes for every (configuration, case) pair, in configuration-major order."""
    pairs = list(itertools.product(configurations, cases))
    with ThreadPoolExecutor(max_workers=max(1, jobs)) as pool:
        return list(pool.map(lambda pair: verify_case(*pair), pairs))
