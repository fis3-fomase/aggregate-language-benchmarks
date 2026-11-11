import pytest

from aggbench_phyelds.flags import UsageError, parse_flags

NAMES = ("mode", "params")
DEFAULTS = {"params": "{}"}


def test_reads_flags_followed_by_their_value() -> None:
    flags = parse_flags(["--mode", "verify", "--params", "{}"], NAMES, DEFAULTS)

    assert flags == {"mode": "verify", "params": "{}"}


def test_reads_flags_joined_to_their_value() -> None:
    assert parse_flags(["--mode=a=b"], NAMES, DEFAULTS)["mode"] == "a=b"


def test_missing_flags_take_their_default() -> None:
    assert parse_flags(["--mode", "verify"], NAMES, DEFAULTS)["params"] == "{}"


@pytest.mark.parametrize(
    ("argv", "problem"),
    [
        (["--mode", "verify", "--colour", "red"], "unknown flag --colour"),
        (["--mode", "verify", "--mode", "timing"], "--mode given twice"),
        (["--mode"], "--mode needs a value"),
        (["verify"], "unexpected argument verify"),
        (["-m", "verify"], "unexpected argument -m"),
        (["--params", "{}"], "missing --mode"),
    ],
)
def test_rejects_command_lines_off_the_usage(argv: list[str], problem: str) -> None:
    with pytest.raises(UsageError, match=problem):
        parse_flags(argv, NAMES, DEFAULTS)
