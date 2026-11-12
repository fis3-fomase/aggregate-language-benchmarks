//! `memory`: heap retained by a warmed-up network, allocated by `R` further steps, and the
//! peak resident set of the process.

use serde::Serialize;

use crate::modes::Rounds;
use crate::network::RoundError;
use crate::probes;
use crate::scenario::Scenario;

/// Heap counters; `None` when the build cannot measure them exactly.
#[derive(Debug, Serialize)]
pub struct MemoryReport {
    /// Live bytes added by building the network and running the warm-up rounds.
    pub retained_bytes: Option<i64>,
    /// Bytes allocated by the measured rounds.
    pub allocated_bytes: Option<u64>,
    /// Peak resident set of the process, in KiB.
    pub peak_rss_kib: Option<u64>,
}

pub fn run(scenario: &Scenario, rounds: Rounds) -> Result<MemoryReport, RoundError> {
    probes::collect_garbage();
    let base = probes::live_bytes();
    let mut network = scenario.network();
    network.run(rounds.warmup)?;
    probes::collect_garbage();
    let retained_bytes = probes::live_bytes()
        .zip(base)
        .map(|(live, base)| live.wrapping_sub(base).cast_signed());
    let start = probes::allocated_bytes();
    network.run(rounds.measure)?;
    let allocated_bytes = probes::allocated_bytes()
        .zip(start)
        .map(|(allocated, start)| allocated - start);
    Ok(MemoryReport {
        retained_bytes,
        allocated_bytes,
        peak_rss_kib: probes::peak_rss_kib(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::programs::Benchmark;
    use crate::test_support::triangle;

    const ROUNDS: Rounds = Rounds {
        warmup: 3,
        measure: 2,
        repetitions: 1,
    };

    #[cfg(not(feature = "count-alloc"))]
    #[test]
    fn heap_bytes_are_unknown_without_the_counting_allocator() {
        let report = run(&triangle(Benchmark::Gradient), ROUNDS).unwrap();
        assert_eq!(report.retained_bytes, None);
        assert_eq!(report.allocated_bytes, None);
    }

    #[cfg(target_os = "linux")]
    #[test]
    fn the_peak_resident_set_is_reported() {
        let report = run(&triangle(Benchmark::Gradient), ROUNDS).unwrap();
        assert!(report.peak_rss_kib.is_some_and(|peak| peak > 0));
    }

    #[cfg(feature = "count-alloc")]
    #[test]
    fn the_counting_allocator_measures_the_heap() {
        let report = run(&triangle(Benchmark::Gradient), ROUNDS).unwrap();
        assert!(report.retained_bytes.is_some());
        assert!(report.allocated_bytes.unwrap() > 0);
    }
}
