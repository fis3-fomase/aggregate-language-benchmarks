//! Golden per-node results of `spec/conformance/cases.json`, checked through `verify`.

use std::fs;
use std::path::PathBuf;

use clap::ValueEnum;
use serde::Deserialize;
use yaair_runner::modes::verify;
use yaair_runner::params::Params;
use yaair_runner::programs::Benchmark;
use yaair_runner::scenario::Scenario;
use yaair_runner::topology::Topology;

const CONFORMANCE_DIR: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../spec/conformance");
const CASE_COUNT: usize = 56;

#[derive(Deserialize)]
struct Suite {
    tolerance: Tolerance,
    cases: Vec<Case>,
}

#[derive(Deserialize)]
struct Tolerance {
    relative: f64,
    absolute: f64,
}

/// `expected[i]` is the result of device `i`; `None` stands for +infinity.
#[derive(Deserialize)]
struct Case {
    id: String,
    topology: PathBuf,
    benchmark: String,
    params: serde_json::Value,
    rounds: u32,
    expected: Vec<Option<f64>>,
}

fn suite() -> Suite {
    let json = fs::read_to_string(PathBuf::from(CONFORMANCE_DIR).join("cases.json")).unwrap();
    serde_json::from_str(&json).unwrap()
}

impl Tolerance {
    fn accepts(&self, actual: Option<f64>, expected: Option<f64>) -> bool {
        match (actual, expected) {
            (Some(actual), Some(expected)) => {
                let scale = actual.abs().max(expected.abs());
                (actual - expected).abs() <= (self.relative * scale).max(self.absolute)
            }
            (actual, expected) => actual == expected,
        }
    }
}

impl Case {
    fn scenario(&self) -> Scenario {
        let topology =
            Topology::load(&PathBuf::from(CONFORMANCE_DIR).join(&self.topology)).unwrap();
        let benchmark = Benchmark::from_str(&self.benchmark, false).unwrap();
        let params = Params::from_json(&self.params.to_string()).unwrap();
        Scenario::new(topology, benchmark, params)
    }

    fn mismatch(&self, tolerance: &Tolerance) -> Option<String> {
        let results = verify::run(&self.scenario(), self.rounds).unwrap().results;
        let agrees = results.len() == self.expected.len()
            && results
                .iter()
                .zip(&self.expected)
                .all(|(&a, &e)| tolerance.accepts(a, e));
        (!agrees).then(|| format!("{}: got {results:?}, expected {:?}", self.id, self.expected))
    }
}

fn check(benchmark: &str) {
    let suite = suite();
    let cases: Vec<&Case> = suite
        .cases
        .iter()
        .filter(|case| case.benchmark == benchmark)
        .collect();
    assert!(!cases.is_empty(), "no conformance case for {benchmark}");
    let mismatches: Vec<String> = cases
        .iter()
        .filter_map(|case| case.mismatch(&suite.tolerance))
        .collect();
    assert!(mismatches.is_empty(), "{}", mismatches.join("\n"));
}

/// One test per benchmark, so that a failure names the workload.
macro_rules! conformance_tests {
    ($($benchmark:ident),+ $(,)?) => {
        const CHECKED: &[&str] = &[$(stringify!($benchmark)),+];
        $(
            #[test]
            fn $benchmark() {
                check(stringify!($benchmark));
            }
        )+
    };
}

conformance_tests!(
    noop,
    state_counter,
    nbr_min,
    gradient,
    channel,
    call_depth,
    comm_width,
    domain_branch,
    vector_payload,
);

#[test]
fn every_case_is_checked() {
    let suite = suite();
    assert_eq!(suite.cases.len(), CASE_COUNT);
    let unchecked: Vec<&str> = suite
        .cases
        .iter()
        .filter(|case| !CHECKED.contains(&case.benchmark.as_str()))
        .map(|case| case.id.as_str())
        .collect();
    assert!(unchecked.is_empty(), "unchecked cases: {unchecked:?}");
}
