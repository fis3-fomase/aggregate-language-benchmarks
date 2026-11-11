//! `timing`: wall and CPU time of `R` steps on a primed network, `M` times.

use std::time::{Duration, Instant};

use serde::Serialize;

use crate::modes::Rounds;
use crate::network::RoundError;
use crate::probes::{self, Elapsed, Stopwatch};
use crate::scenario::Scenario;

/// Steps run after a reset, before measuring, so that every inbox is filled.
const PRIMING_STEPS: u32 = 2;

#[derive(Debug, Serialize)]
pub struct TimingReport {
    /// Wall time of the very first step of the process.
    pub cold_round_ns: u64,
    pub samples: Vec<Sample>,
    pub checksum: f64,
}

/// Times of a whole measured window of `R` steps.
#[derive(Debug, Serialize)]
pub struct Sample {
    pub wall_ns: u64,
    pub cpu_ns: Option<u64>,
}

impl From<Elapsed> for Sample {
    fn from(elapsed: Elapsed) -> Self {
        Self {
            wall_ns: nanos(elapsed.wall),
            cpu_ns: elapsed.cpu.map(nanos),
        }
    }
}

pub fn run(scenario: &Scenario, rounds: Rounds) -> Result<TimingReport, RoundError> {
    let mut network = scenario.network();
    let cold = Instant::now();
    let mut checksum = network.step()?;
    let cold_round_ns = nanos(cold.elapsed());
    checksum += network.run(rounds.warmup.saturating_sub(1))?;
    let mut samples = Vec::new();
    for _ in 0..rounds.repetitions {
        network.reset();
        network.run(PRIMING_STEPS)?;
        probes::collect_garbage();
        let window = Stopwatch::start();
        checksum += network.run(rounds.measure)?;
        samples.push(Sample::from(window.elapsed()));
    }
    Ok(TimingReport {
        cold_round_ns,
        samples,
        checksum,
    })
}

fn nanos(duration: Duration) -> u64 {
    u64::try_from(duration.as_nanos()).unwrap_or(u64::MAX)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::programs::Benchmark;
    use crate::test_support::{TRIANGLE_NODES, triangle};

    const ROUNDS: Rounds = Rounds {
        warmup: 3,
        measure: 2,
        repetitions: 4,
    };

    #[test]
    fn takes_one_sample_per_repetition() {
        let report = run(&triangle(Benchmark::Noop), ROUNDS).unwrap();
        assert_eq!(report.samples.len(), ROUNDS.repetitions as usize);
    }

    #[test]
    fn measures_cpu_time_where_the_platform_exposes_it() {
        let report = run(&triangle(Benchmark::Noop), ROUNDS).unwrap();
        let measured = report.samples.iter().all(|sample| sample.cpu_ns.is_some());
        assert_eq!(measured, cfg!(unix));
    }

    #[test]
    fn the_checksum_covers_the_cold_warm_up_and_measured_rounds() {
        // Each device counts its rounds: the checksum of round r is TRIANGLE_NODES * r.
        let cold = 1;
        let warm_up = 2 + 3;
        let window_after_two_priming_rounds = 3 + 4;
        let rounds = cold + warm_up + ROUNDS.repetitions * window_after_two_priming_rounds;
        let report = run(&triangle(Benchmark::StateCounter), ROUNDS).unwrap();
        assert_eq!(report.checksum, f64::from(rounds) * TRIANGLE_NODES as f64);
    }
}
