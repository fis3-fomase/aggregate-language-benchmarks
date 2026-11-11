//! The single JSON line printed on stdout (`spec/schemas/runner-output.schema.json`).

use std::fmt;

use serde::Serialize;

use crate::modes::verify::VerifyReport;

#[derive(Debug, Serialize)]
#[serde(tag = "mode", rename_all = "snake_case")]
pub enum Output {
    Verify(VerifyReport),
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
}
