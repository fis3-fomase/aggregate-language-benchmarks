from aggbench_phyelds import verify
from aggbench_phyelds.experiment import Rounds
from tests.builders import experiment
from tests.fakes import FakeProbes
from tests.spec import LINE_10


def test_reports_the_results_of_the_last_round_with_null_for_infinity() -> None:
    probes = FakeProbes()

    three_rounds = Rounds(warmup=0, measure=3, repetitions=1)

    document = verify.run(experiment("gradient", topology=LINE_10, rounds=three_rounds), probes)

    assert document == {"mode": "verify", "results": [0.0, 1.0, 2.3] + [None] * 7}
    assert probes.events == []
