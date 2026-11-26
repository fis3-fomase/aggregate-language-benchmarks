"""Command line of the runner (``docs/runner-contract.md``, section 1)."""

import json
from collections.abc import Collection, Mapping
from dataclasses import dataclass

from aggbench_phyelds.experiment import Rounds
from aggbench_phyelds.flags import PREFIX, UsageError, parse_flags
from aggbench_phyelds.params import Params, params_from_json
from aggbench_phyelds.profiles import DEFAULT, PROFILES, Profile

TOPOLOGY = "topology"
BENCHMARK = "benchmark"
PARAMS = "params"
WARMUP_ROUNDS = "warmup-rounds"
MEASURE_ROUNDS = "measure-rounds"
REPETITIONS = "repetitions"
MODE = "mode"
PROFILE = "profile"
NAMES = (TOPOLOGY, BENCHMARK, PARAMS, WARMUP_ROUNDS, MEASURE_ROUNDS, REPETITIONS, MODE, PROFILE)
DEFAULTS = {PARAMS: "{}", PROFILE: DEFAULT}

USAGE = (
    "usage: aggbench_phyelds --topology <file.json> --benchmark <name> --params <json-object>"
    " --warmup-rounds <W> --measure-rounds <R> --repetitions <M>"
    " --mode <verify|timing|memory|comm> [--profile <compact|debug>]"
)


@dataclass(frozen=True)
class Options:
    topology: str
    benchmark: str
    params: Params
    rounds: Rounds
    mode: str
    profile: Profile


def parse_options(argv: list[str], benchmarks: Collection[str], modes: Collection[str]) -> Options:
    """
    The options of the command line ``argv`` (without the program name).

    Raises:
        UsageError: If ``argv`` does not follow ``USAGE``.
    """
    flags = parse_flags(argv, NAMES, DEFAULTS)
    return Options(
        topology=flags[TOPOLOGY],
        benchmark=_choice(flags, BENCHMARK, benchmarks),
        params=_params(flags[PARAMS]),
        rounds=Rounds(
            warmup=_count(flags, WARMUP_ROUNDS, minimum=0),
            measure=_count(flags, MEASURE_ROUNDS, minimum=1),
            repetitions=_count(flags, REPETITIONS, minimum=1),
        ),
        mode=_choice(flags, MODE, modes),
        profile=PROFILES[_choice(flags, PROFILE, PROFILES)],
    )


def _choice(flags: Mapping[str, str], name: str, choices: Collection[str]) -> str:
    value = flags[name]
    if value not in choices:
        raise UsageError(f"{PREFIX}{name} must be one of {', '.join(sorted(choices))}, not {value}")
    return value


def _count(flags: Mapping[str, str], name: str, minimum: int) -> int:
    try:
        count = int(flags[name])
    except ValueError:
        raise UsageError(f"{PREFIX}{name} must be an integer, not {flags[name]}") from None
    if count < minimum:
        raise UsageError(f"{PREFIX}{name} must be at least {minimum}, not {count}")
    return count


def _params(text: str) -> Params:
    try:
        return params_from_json(json.loads(text))
    except ValueError as error:
        raise UsageError(f"{PREFIX}{PARAMS}: {error}") from None
