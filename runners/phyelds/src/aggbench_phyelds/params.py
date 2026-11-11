"""Structural parameters of the parametric workloads (``--params``)."""

from dataclasses import dataclass

DEFAULTS = {"depth": 8, "width": 4, "branches": 4, "payload_len": 1}
MINIMUM = 1


@dataclass(frozen=True)
class Params:
    """Values of every parameter: each workload reads the ones it needs."""

    depth: int
    width: int
    branches: int
    payload_len: int


def params_from_json(document: object) -> Params:
    """
    The parameters given as the JSON object ``document``, completed with the defaults and
    clamped to ``MINIMUM``.

    Raises:
        ValueError: If ``document`` is not an object of known integer parameters.
    """
    if not isinstance(document, dict):
        raise ValueError(f"params must be a JSON object, not {document!r}")
    unknown = sorted(set(document) - set(DEFAULTS))
    if unknown:
        raise ValueError(f"unknown param(s): {', '.join(unknown)}")
    values = dict(DEFAULTS)
    values.update(document)
    for name, value in values.items():
        if type(value) is not int:
            raise ValueError(f"param {name} must be an integer, not {value!r}")
    return Params(**{name: max(MINIMUM, value) for name, value in values.items()})
