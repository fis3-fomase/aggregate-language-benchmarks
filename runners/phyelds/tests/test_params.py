import pytest

from aggbench_phyelds.params import Params, params_from_json


def test_missing_parameters_take_their_defaults() -> None:
    assert params_from_json({}) == Params(depth=8, width=4, branches=4, payload_len=1)


def test_given_parameters_override_the_defaults() -> None:
    params = params_from_json({"depth": 16, "payload_len": 64})

    assert params == Params(depth=16, width=4, branches=4, payload_len=64)


def test_values_below_one_are_clamped_to_one() -> None:
    params = params_from_json({"width": 0, "branches": -3})

    assert (params.width, params.branches) == (1, 1)


@pytest.mark.parametrize(
    "document",
    [[], "depth", {"colour": 1}, {"depth": "deep"}, {"depth": 2.5}, {"depth": True}],
)
def test_rejects_malformed_parameters(document: object) -> None:
    with pytest.raises(ValueError, match="param"):
        params_from_json(document)
