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
