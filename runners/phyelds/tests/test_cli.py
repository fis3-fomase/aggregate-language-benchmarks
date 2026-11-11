import pytest

from aggbench_phyelds.cli import Options, parse_options
from aggbench_phyelds.experiment import Rounds
from aggbench_phyelds.flags import UsageError
from aggbench_phyelds.params import params_from_json

BENCHMARKS = ("noop", "call_depth")
MODES = ("verify", "timing")
FLAGS = {
    "topology": "graph.json",
    "benchmark": "call_depth",
    "params": '{"depth": 16}',
    "warmup-rounds": "3",
    "measure-rounds": "5",
    "repetitions": "2",
    "mode": "timing",
}


def command_line(**changes: str | None) -> list[str]:
    flags = FLAGS | {name.replace("_", "-"): value for name, value in changes.items()}
    return [
        token
        for name, value in flags.items()
        if value is not None
        for token in (f"--{name}", value)
    ]


def parse(argv: list[str]) -> Options:
    return parse_options(argv, BENCHMARKS, MODES)


def test_reads_every_option() -> None:
    assert parse(command_line()) == Options(
        topology="graph.json",
        benchmark="call_depth",
        params=params_from_json({"depth": 16}),
        rounds=Rounds(warmup=3, measure=5, repetitions=2),
        mode="timing",
    )


def test_params_default_to_an_empty_object() -> None:
    assert parse(command_line(params=None)).params == params_from_json({})


def test_warmup_may_be_empty() -> None:
    assert parse(command_line(warmup_rounds="0")).rounds.warmup == 0


@pytest.mark.parametrize(
    "changes",
    [
        {"benchmark": "fibonacci"},
        {"mode": "profile"},
        {"params": "{depth: 16}"},
        {"params": '{"colour": 1}'},
        {"warmup_rounds": "-1"},
        {"measure_rounds": "0"},
        {"repetitions": "0"},
        {"repetitions": "two"},
        {"topology": None},
    ],
)
def test_rejects_invalid_options(changes: dict[str, str | None]) -> None:
    with pytest.raises(UsageError):
        parse(command_line(**changes))
