"""Typed view of the JSON line a runner prints for each measurement mode.

Parsing is strict: a runner that breaks the contract fails loudly with a message naming
the offending field, instead of silently producing wrong numbers.
"""

from __future__ import annotations

from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from enum import StrEnum
from typing import Any, Literal, overload


class Mode(StrEnum):
    VERIFY = "verify"
    TIMING = "timing"
    MEMORY = "memory"
    COMM = "comm"


MEASUREMENT_MODES = (Mode.TIMING, Mode.MEMORY, Mode.COMM)


def measurement_modes(raw: Sequence[str]) -> tuple[Mode, ...]:
    """Parse measurement mode names; ``verify`` and unknown names are errors."""
    modes = tuple(Mode(mode) for mode in raw)
    invalid = [mode for mode in modes if mode not in MEASUREMENT_MODES]
    if invalid:
        raise ValueError(f"{invalid[0].value!r} is not a measurement mode")
    return modes


class RunnerOutputError(ValueError):
    """The runner output does not respect the runner contract."""


@dataclass(frozen=True)
class VerifyOutput:
    results: tuple[float | None, ...]


@dataclass(frozen=True)
class TimingSample:
    wall_ns: int
    cpu_ns: int | None


@dataclass(frozen=True)
class TimingOutput:
    cold_round_ns: int
    samples: tuple[TimingSample, ...]
    checksum: float


@dataclass(frozen=True)
class MemoryOutput:
    retained_bytes: int | None
    allocated_bytes: int | None
    peak_rss_kib: int | None


@dataclass(frozen=True)
class NodeMessages:
    entries: int
    max_depth: int | None
    bytes_to: tuple[int, ...]
    broadcastable: bool


@dataclass(frozen=True)
class CommOutput:
    wire_format: str
    nodes: tuple[NodeMessages, ...]


RunnerOutput = VerifyOutput | TimingOutput | MemoryOutput | CommOutput

Document = Mapping[str, Any]


def _field(document: Document, name: str) -> Any:
    if name not in document:
        raise RunnerOutputError(f"missing field {name!r}")
    return document[name]


def _as_integer(value: Any, name: str) -> int:
    if not isinstance(value, int) or isinstance(value, bool):
        raise RunnerOutputError(f"{name!r} must be an integer, got {value!r}")
    return value


def _as_optional_integer(value: Any, name: str) -> int | None:
    if value is None:
        return None
    if not isinstance(value, int) or isinstance(value, bool):
        raise RunnerOutputError(f"{name!r} must be an integer or null, got {value!r}")
    return value


def _integer(document: Document, name: str) -> int:
    return _as_integer(_field(document, name), name)


def _optional_integer(document: Document, name: str) -> int | None:
    return _as_optional_integer(_field(document, name), name)


def _number(value: Any, name: str) -> float:
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise RunnerOutputError(f"{name!r} must be a number, got {value!r}")
    return float(value)


def _list(document: Document, name: str) -> list[Any]:
    value = _field(document, name)
    if not isinstance(value, list):
        raise RunnerOutputError(f"{name!r} must be a list")
    return value


def _verify(document: Document) -> VerifyOutput:
    results = _list(document, "results")
    return VerifyOutput(
        tuple(None if value is None else _number(value, "results") for value in results)
    )


def _timing(document: Document) -> TimingOutput:
    cold_round_ns = _integer(document, "cold_round_ns")
    samples = tuple(
        TimingSample(wall_ns=_integer(raw, "wall_ns"), cpu_ns=_optional_integer(raw, "cpu_ns"))
        for raw in _list(document, "samples")
    )
    if not samples:
        raise RunnerOutputError("timing output needs at least one sample")
    checksum = _number(_field(document, "checksum"), "checksum")
    return TimingOutput(cold_round_ns=cold_round_ns, samples=samples, checksum=checksum)


def _memory(document: Document) -> MemoryOutput:
    return MemoryOutput(
        retained_bytes=_optional_integer(document, "retained_bytes"),
        allocated_bytes=_optional_integer(document, "allocated_bytes"),
        peak_rss_kib=_optional_integer(document, "peak_rss_kib"),
    )


def _node_messages(raw: Document) -> NodeMessages:
    entries = _integer(raw, "entries")
    max_depth = _optional_integer(raw, "max_depth")
    bytes_to = tuple(_as_integer(size, "bytes_to") for size in _list(raw, "bytes_to"))
    broadcastable = _field(raw, "broadcastable")
    if not isinstance(broadcastable, bool):
        raise RunnerOutputError("'broadcastable' must be a boolean")
    return NodeMessages(entries, max_depth, bytes_to, broadcastable)


def _comm(document: Document) -> CommOutput:
    wire_format = _field(document, "wire_format")
    if not isinstance(wire_format, str):
        raise RunnerOutputError("'wire_format' must be a string")
    nodes = tuple(_node_messages(raw) for raw in _list(document, "nodes"))
    return CommOutput(wire_format=wire_format, nodes=nodes)


_PARSERS: dict[Mode, Callable[[Document], RunnerOutput]] = {
    Mode.VERIFY: _verify,
    Mode.TIMING: _timing,
    Mode.MEMORY: _memory,
    Mode.COMM: _comm,
}


@overload
def parse_output(mode: Literal[Mode.VERIFY], document: Document) -> VerifyOutput: ...
@overload
def parse_output(mode: Literal[Mode.TIMING], document: Document) -> TimingOutput: ...
@overload
def parse_output(mode: Literal[Mode.MEMORY], document: Document) -> MemoryOutput: ...
@overload
def parse_output(mode: Literal[Mode.COMM], document: Document) -> CommOutput: ...
@overload
def parse_output(mode: Mode, document: Document) -> RunnerOutput: ...


def parse_output(mode: Mode, document: Document) -> RunnerOutput:
    """Validate ``document`` as the output of ``mode`` and convert it to its typed form."""
    if document.get("mode") != mode.value:
        raise RunnerOutputError(f"expected mode {mode.value!r}, got {document.get('mode')!r}")
    return _PARSERS[mode](document)
