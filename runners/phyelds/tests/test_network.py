import pytest

from aggbench_phyelds.profiles import PROFILES
from tests.builders import experiment

NODES = 16


def test_steps_return_the_sum_of_their_checksums() -> None:
    network = experiment("state_counter").network()

    assert network.steps(3) == NODES * (1 + 2 + 3)
    assert network.results == [3.0] * NODES


def test_a_reset_network_starts_again_from_the_first_round() -> None:
    network = experiment("state_counter").network()
    network.steps(4)

    network.reset()

    assert network.step() == NODES * 1


def test_checksum_skips_infinite_results() -> None:
    network = experiment("gradient").network()

    assert network.step() == 0.0


def test_a_step_does_not_mutate_messages_from_the_previous_round() -> None:
    network = experiment("gradient").network()
    network.step()
    messages = [network.outbox(device) for device in range(NODES)]
    snapshots = [message.copy() for message in messages]

    network.step()

    assert messages == snapshots


@pytest.mark.parametrize(("profile", "key_type"), [("compact", int), ("debug", str)])
def test_keys_the_messages_with_the_paths_of_the_profile(profile: str, key_type: type) -> None:
    network = experiment("gradient", profile=PROFILES[profile]).network()
    network.step()

    assert {type(path) for path in network.outbox(0)} == {key_type}
