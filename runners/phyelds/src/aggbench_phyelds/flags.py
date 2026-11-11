"""
Minimal ``--name value`` command line parser.

MicroPython has no ``argparse``: this is the subset of it the runner needs, on both runtimes.
"""

from collections.abc import Collection, Iterator, Mapping, Sequence

PREFIX = "--"


class UsageError(Exception):
    """The command line does not follow the usage of the program."""


def parse_flags(
    argv: Sequence[str], names: Collection[str], defaults: Mapping[str, str]
) -> dict[str, str]:
    """
    The value of each flag in ``names``, given as ``--name value`` or ``--name=value``; the
    flags left out take their value in ``defaults``, and are required if they have none.

    Raises:
        UsageError: On unknown, repeated, incomplete or missing flags, and on arguments
            that are not flags.
    """
    given: dict[str, str] = {}
    tokens = iter(argv)
    for token in tokens:
        name, value = _flag(token, tokens)
        if name not in names:
            raise UsageError(f"unknown flag {PREFIX}{name}")
        if name in given:
            raise UsageError(f"{PREFIX}{name} given twice")
        given[name] = value
    missing = [PREFIX + name for name in names if name not in given and name not in defaults]
    if missing:
        raise UsageError(f"missing {', '.join(missing)}")
    values = dict(defaults)
    values.update(given)
    return values


def _flag(token: str, following: Iterator[str]) -> tuple[str, str]:
    """The name and value of the flag ``token``, whose value may be the next of ``following``."""
    if not token.startswith(PREFIX):
        raise UsageError(f"unexpected argument {token}")
    name, joined, value = token[len(PREFIX) :].partition("=")
    if joined:
        return name, value
    separate = next(following, None)
    if separate is None:
        raise UsageError(f"{PREFIX}{name} needs a value")
    return name, separate
