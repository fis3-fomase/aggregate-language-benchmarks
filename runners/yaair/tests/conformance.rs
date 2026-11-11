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

#[test]
fn noop() {
    check("noop");
}

#[test]
fn state_counter() {
    check("state_counter");
}

#[test]
fn nbr_min() {
    check("nbr_min");
}

#[test]
fn gradient() {
    check("gradient");
}

#[test]
fn channel() {
    check("channel");
}

#[test]
fn call_depth() {
    check("call_depth");
}

#[test]
fn comm_width() {
    check("comm_width");
}

#[test]
fn domain_branch() {
    check("domain_branch");
}
