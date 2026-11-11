//! The runner binary: exit codes and the single JSON line on stdout.
#![cfg(not(target_os = "wasi"))]

use std::process::{Command, Output};

use serde_json::Value;

const TOPOLOGY: &str = concat!(
    env!("CARGO_MANIFEST_DIR"),
    "/../../spec/conformance/topologies/kreg_n16_k4_s7.json"
);
const NODES: usize = 16;
const SUCCESS: i32 = 0;
const FAILURE: i32 = 1;
const USAGE_ERROR: i32 = 2;

/// Runs the runner with valid arguments, with the `(flag, value)` pairs of `changes`
/// replaced or added.
fn run(changes: &[(&str, &str)]) -> Output {
    let mut flags = vec![
        ("--topology", TOPOLOGY),
        ("--benchmark", "gradient"),
        ("--params", "{}"),
        ("--warmup-rounds", "3"),
        ("--measure-rounds", "5"),
        ("--repetitions", "3"),
        ("--mode", "verify"),
    ];
    for &(flag, value) in changes {
        match flags.iter_mut().find(|(known, _)| *known == flag) {
            Some(entry) => entry.1 = value,
            None => flags.push((flag, value)),
        }
    }
    Command::new(env!("CARGO_BIN_EXE_yaair-runner"))
        .args(flags.into_iter().flat_map(|(flag, value)| [flag, value]))
        .output()
        .unwrap()
}

/// The JSON object printed by a successful run, checked to be a single line.
fn json_line(changes: &[(&str, &str)]) -> Value {
    let output = run(changes);
    assert_eq!(output.status.code(), Some(SUCCESS), "{output:?}");
    let stdout = String::from_utf8(output.stdout).unwrap();
    assert_eq!(stdout.lines().count(), 1, "{stdout}");
    serde_json::from_str(&stdout).unwrap()
}

fn exit_code(changes: &[(&str, &str)]) -> Option<i32> {
    let output = run(changes);
    assert!(output.stdout.is_empty());
    output.status.code()
}

#[test]
fn verify_prints_the_result_of_every_device() {
    let json = json_line(&[("--mode", "verify")]);
    assert_eq!(json["mode"], "verify");
    assert_eq!(json["results"].as_array().unwrap().len(), NODES);
    assert_eq!(json["results"][0], 0.0);
}

#[test]
fn timing_prints_one_sample_per_repetition() {
    let json = json_line(&[("--mode", "timing"), ("--repetitions", "3")]);
    assert_eq!(json["mode"], "timing");
    assert!(json["cold_round_ns"].is_u64());
    assert!(json["checksum"].is_f64());
    let samples = json["samples"].as_array().unwrap();
    assert_eq!(samples.len(), 3);
    assert!(
        samples
            .iter()
            .all(|sample| sample["wall_ns"].is_u64() && sample["cpu_ns"].is_u64())
    );
}

#[test]
fn memory_prints_heap_counters_only_with_the_counting_allocator() {
    let json = json_line(&[("--mode", "memory")]);
    assert_eq!(json["mode"], "memory");
    if cfg!(feature = "count-alloc") {
        assert!(json["retained_bytes"].as_i64().unwrap() > 0);
        assert!(json["allocated_bytes"].as_u64().unwrap() > 0);
    } else {
        assert!(json["retained_bytes"].is_null());
        assert!(json["allocated_bytes"].is_null());
    }
}

#[test]
fn comm_describes_the_broadcast_of_every_device() {
    let json = json_line(&[("--mode", "comm")]);
    assert_eq!(json["mode"], "comm");
    assert_eq!(json["wire_format"], "yaair-bincode");
    let nodes = json["nodes"].as_array().unwrap();
    assert_eq!(nodes.len(), NODES);
    for node in nodes {
        assert_eq!(node["entries"], 1);
        assert_eq!(node["max_depth"], 1);
        assert_eq!(node["bytes_to"], serde_json::json!([51, 51, 51, 51]));
        assert_eq!(node["broadcastable"], true);
    }
}

#[test]
fn usage_errors_exit_with_code_2() {
    assert_eq!(exit_code(&[("--target-id", "x")]), Some(USAGE_ERROR));
    assert_eq!(exit_code(&[("--benchmark", "fib")]), Some(USAGE_ERROR));
    assert_eq!(exit_code(&[("--mode", "profile")]), Some(USAGE_ERROR));
    assert_eq!(exit_code(&[("--params", "{")]), Some(USAGE_ERROR));
    assert_eq!(
        exit_code(&[("--params", r#"{"size": 1}"#)]),
        Some(USAGE_ERROR)
    );
}

#[test]
fn other_failures_exit_with_code_1() {
    assert_eq!(
        exit_code(&[("--topology", "/nonexistent.json")]),
        Some(FAILURE)
    );
}
