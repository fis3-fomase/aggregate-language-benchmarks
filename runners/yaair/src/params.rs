//! Workload parameters passed as a JSON object with `--params`.

use serde::Deserialize;

/// Smallest accepted value: lower values are clamped to it.
const MIN_VALUE: i64 = 1;

#[derive(Debug, thiserror::Error)]
pub enum ParamsError {
    #[error("malformed parameters: {0}")]
    Json(#[from] serde_json::Error),
    #[error("parameter {name} = {value} is out of range")]
    OutOfRange { name: &'static str, value: i64 },
}

/// Structural parameters of the parametric workloads (ignored by the others).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Params {
    pub depth: u32,
    pub width: u32,
    pub branches: u32,
    pub payload_len: usize,
}

impl Default for Params {
    fn default() -> Self {
        Self {
            depth: 8,
            width: 4,
            branches: 4,
            payload_len: 1,
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct RawParams {
    depth: Option<i64>,
    width: Option<i64>,
    branches: Option<i64>,
    payload_len: Option<i64>,
}

impl Params {
    pub fn from_json(json: &str) -> Result<Self, ParamsError> {
        let raw: RawParams = serde_json::from_str(json)?;
        let defaults = Self::default();
        Ok(Self {
            depth: clamped("depth", raw.depth, defaults.depth)?,
            width: clamped("width", raw.width, defaults.width)?,
            branches: clamped("branches", raw.branches, defaults.branches)?,
            payload_len: clamped("payload_len", raw.payload_len, defaults.payload_len)?,
        })
    }
}

fn clamped<T: TryFrom<i64>>(
    name: &'static str,
    value: Option<i64>,
    default: T,
) -> Result<T, ParamsError> {
    value.map_or(Ok(default), |value| {
        T::try_from(value.max(MIN_VALUE)).map_err(|_| ParamsError::OutOfRange { name, value })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_empty_object_selects_the_defaults() {
        let params = Params::from_json("{}").unwrap();
        assert_eq!(params, Params::default());
        assert_eq!(
            params,
            Params {
                depth: 8,
                width: 4,
                branches: 4,
                payload_len: 1
            }
        );
    }

    #[test]
    fn reads_every_known_key() {
        let json = r#"{"depth": 16, "width": 2, "branches": 3, "payload_len": 64}"#;
        let params = Params::from_json(json).unwrap();
        assert_eq!(
            params,
            Params {
                depth: 16,
                width: 2,
                branches: 3,
                payload_len: 64
            }
        );
    }

    #[test]
    fn clamps_values_lower_than_one() {
        let params = Params::from_json(r#"{"depth": 0, "payload_len": -5}"#).unwrap();
        assert_eq!(params.depth, 1);
        assert_eq!(params.payload_len, 1);
    }

    #[test]
    fn rejects_unknown_keys() {
        assert!(Params::from_json(r#"{"depht": 3}"#).is_err());
    }

    #[test]
    fn rejects_malformed_or_non_object_json() {
        for json in ["{", "[]", "3", r#"{"depth": 1.5}"#, r#"{"depth": "3"}"#] {
            assert!(Params::from_json(json).is_err(), "{json} accepted");
        }
    }

    #[test]
    fn rejects_values_out_of_range() {
        assert!(Params::from_json(r#"{"width": 5000000000}"#).is_err());
    }
}
