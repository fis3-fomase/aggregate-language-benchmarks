//! `comm`: structure and size of the messages sent in the last of `W` steps.

use serde::Serialize;

use crate::error::Error;
use crate::modes::Rounds;
use crate::scenario::Scenario;
use crate::wire::{MessageShape, WIRE_FORMAT, WireError};

/// YAAIR serializes a single outbound message per round: every neighbor gets its bytes.
const BROADCASTABLE: bool = true;

#[derive(Debug, Serialize)]
pub struct CommReport {
    pub wire_format: &'static str,
    pub nodes: Vec<NodeMessages>,
}

/// The message a device sent in the last step.
#[derive(Debug, Serialize)]
pub struct NodeMessages {
    /// Alignment paths carrying a value.
    pub entries: usize,
    /// Longest alignment path, in tokens.
    pub max_depth: usize,
    /// Encoded size of the message received by each neighbor, in topology order.
    pub bytes_to: Vec<usize>,
    pub broadcastable: bool,
}

/// Describes the messages of the last warm-up step: `rounds.warmup` must be at least 1.
pub fn run(scenario: &Scenario, rounds: Rounds) -> Result<CommReport, Error> {
    let mut network = scenario.network();
    network.run(rounds.warmup)?;
    let degrees = scenario.topology().neighbors.iter().map(Vec::len);
    let nodes = network
        .sent()
        .iter()
        .zip(degrees)
        .map(|(message, degree)| NodeMessages::broadcast(message.wire(), degree))
        .collect::<Result<_, _>>()?;
    Ok(CommReport {
        wire_format: WIRE_FORMAT,
        nodes,
    })
}

impl NodeMessages {
    fn broadcast(wire: &[u8], degree: usize) -> Result<Self, WireError> {
        let shape = MessageShape::of(wire)?;
        Ok(Self {
            entries: shape.entries,
            max_depth: shape.max_depth,
            bytes_to: vec![wire.len(); degree],
            broadcastable: BROADCASTABLE,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::programs::Benchmark;
    use crate::test_support::{TRIANGLE_NODES, triangle};

    const ROUNDS: Rounds = Rounds {
        warmup: 3,
        measure: 1,
        repetitions: 1,
    };

    fn nodes(benchmark: Benchmark) -> Vec<NodeMessages> {
        let report = run(&triangle(benchmark), ROUNDS).unwrap();
        assert_eq!(report.wire_format, "yaair-bincode");
        assert_eq!(report.nodes.len(), TRIANGLE_NODES);
        report.nodes
    }

    #[test]
    fn every_neighbor_receives_the_same_broadcast_message() {
        for node in nodes(Benchmark::Gradient) {
            assert_eq!(node.bytes_to, [51, 51]);
            assert!(node.broadcastable);
        }
    }

    #[test]
    fn counts_the_entries_of_a_message() {
        assert!(
            nodes(Benchmark::Gradient)
                .iter()
                .all(|node| node.entries == 1)
        );
        assert!(
            nodes(Benchmark::Channel)
                .iter()
                .all(|node| node.entries == 3)
        );
    }

    #[test]
    fn measures_the_depth_of_the_alignment_paths() {
        assert!(
            nodes(Benchmark::Gradient)
                .iter()
                .all(|node| node.max_depth == 1)
        );
        let default_call_depth = 8;
        let call_depth = nodes(Benchmark::CallDepth);
        assert!(
            call_depth
                .iter()
                .all(|node| node.max_depth == default_call_depth)
        );
    }
}
