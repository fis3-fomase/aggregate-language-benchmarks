import tracemalloc

from aggbench_phyelds import timing
from aggbench_phyelds.cpython_probes import CPythonProbes
from aggbench_phyelds.experiment import Rounds
from tests.builders import experiment
from tests.fakes import CPU_NS, WALL_NS, FakeProbes

NODES = 16


def rounds_checksum(*rounds: int) -> float:
    """Checksum of state_counter over the given rounds: every node counts its rounds."""
    return float(NODES * sum(rounds))


def test_times_the_cold_round_and_each_repetition() -> None:
    probes = FakeProbes()

    document = timing.run(experiment("state_counter"), probes)

    assert document["cold_round_ns"] == WALL_NS
    assert document["samples"] == [{"wall_ns": WALL_NS, "cpu_ns": CPU_NS}] * 2
    assert probes.events == ["measure", "collect", "measure", "collect", "measure"]


def test_repetitions_restart_from_a_fresh_primed_network() -> None:
    rounds = Rounds(warmup=2, measure=3, repetitions=2)

    document = timing.run(experiment("state_counter", rounds=rounds), FakeProbes())

    warmup = rounds_checksum(1, 2)
    repetition = rounds_checksum(3, 4, 5)
    assert document["checksum"] == warmup + 2 * repetition


def test_the_cold_round_runs_even_without_warmup() -> None:
    rounds = Rounds(warmup=0, measure=1, repetitions=1)

    document = timing.run(experiment("state_counter", rounds=rounds), FakeProbes())

    assert document["checksum"] == rounds_checksum(1) + rounds_checksum(3)


def test_reports_integer_nanoseconds_without_tracing_the_heap() -> None:
    document = timing.run(experiment("gradient"), CPythonProbes())

    assert document["mode"] == "timing"
    assert isinstance(document["cold_round_ns"], int)
    assert all(isinstance(sample["cpu_ns"], int) for sample in document["samples"])
    assert not tracemalloc.is_tracing()
