//! The single JSON line printed on stdout (`spec/schemas/runner-output.schema.json`).

use std::fmt;

use serde::Serialize;

use crate::modes::comm::CommReport;
use crate::modes::memory::MemoryReport;
use crate::modes::timing::TimingReport;
use crate::modes::verify::VerifyReport;

#[derive(Debug, Serialize)]
#[serde(tag = "mode", rename_all = "snake_case")]
pub enum Output {
    Verify(VerifyReport),
    Timing(TimingReport),
    Memory(MemoryReport),
    Comm(CommReport),
}

impl fmt::Display for Output {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        let json = serde_json::to_string(self).map_err(|_| fmt::Error)?;
        formatter.write_str(&json)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::modes::comm::NodeMessages;
    use crate::modes::timing::Sample;

    #[test]
    fn verify_reports_non_finite_results_as_null() {
        let output = Output::Verify(VerifyReport {
            results: vec![Some(0.0), Some(2.5999999999999996), None],
        });
        assert_eq!(
            output.to_string(),
            r#"{"mode":"verify","results":[0.0,2.5999999999999996,null]}"#
        );
    }

    #[test]
    fn timing_reports_integer_nanoseconds() {
        let output = Output::Timing(TimingReport {
            cold_round_ns: 81234,
            samples: vec![Sample {
                wall_ns: 1203345,
                cpu_ns: None,
            }],
            checksum: 4312.5,
        });
        let expected = r#"{"mode":"timing","cold_round_ns":81234,"samples":[{"wall_ns":1203345,"cpu_ns":null}],"checksum":4312.5}"#;
        assert_eq!(output.to_string(), expected);
    }

    #[test]
    fn memory_reports_unknown_counters_as_null() {
        let output = Output::Memory(MemoryReport {
            retained_bytes: Some(-12),
            allocated_bytes: None,
            peak_rss_kib: Some(4096),
        });
        let expected =
            r#"{"mode":"memory","retained_bytes":-12,"allocated_bytes":null,"peak_rss_kib":4096}"#;
        assert_eq!(output.to_string(), expected);
    }

    #[test]
    fn comm_describes_the_messages_of_every_node() {
        let output = Output::Comm(CommReport {
            wire_format: "yaair-bincode",
            nodes: vec![NodeMessages {
                entries: 1,
                max_depth: 1,
                bytes_to: vec![51, 51],
                broadcastable: true,
            }],
        });
        let expected = r#"{"mode":"comm","wire_format":"yaair-bincode","nodes":[{"entries":1,"max_depth":1,"bytes_to":[51,51],"broadcastable":true}]}"#;
        assert_eq!(output.to_string(), expected);
    }
}
