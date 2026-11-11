//! `verify`: results of the last of `R` rounds on a fresh network.

use serde::Serialize;

use crate::network::RoundError;
use crate::scenario::Scenario;

#[derive(Debug, Serialize)]
pub struct VerifyReport {
    /// Result of each device; `None` when it is not finite.
    pub results: Vec<Option<f64>>,
}

pub fn run(scenario: &Scenario, rounds: u32) -> Result<VerifyReport, RoundError> {
    let mut network = scenario.network();
    for _ in 0..rounds {
        network.step()?;
    }
    let results = network
        .results()
        .map(|result| Some(result).filter(|r| r.is_finite()));
    Ok(VerifyReport {
        results: results.collect(),
    })
}
