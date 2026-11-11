//! Command line (contract §1).

use std::ffi::OsString;
use std::path::PathBuf;

use clap::error::ErrorKind;
use clap::{CommandFactory, Parser};

use crate::modes::{Mode, Rounds};
use crate::params::Params;
use crate::programs::Benchmark;

#[derive(Debug, Parser)]
#[command(
    name = "yaair-runner",
    about = "YAAIR runner of the aggregate language microbenchmarks"
)]
pub struct Cli {
    /// Topology file
    #[arg(long)]
    pub topology: PathBuf,
    /// Workload to run
    #[arg(long, value_enum)]
    pub benchmark: Benchmark,
    /// Workload parameters, as a JSON object
    #[arg(long, default_value = "{}", value_parser = Params::from_json)]
    pub params: Params,
    /// Rounds executed before measuring
    #[arg(long)]
    pub warmup_rounds: u32,
    /// Rounds per measured sample (rounds to run in verify mode)
    #[arg(long, value_parser = clap::value_parser!(u32).range(1..))]
    pub measure_rounds: u32,
    /// Number of timing samples
    #[arg(long, value_parser = clap::value_parser!(u32).range(1..))]
    pub repetitions: u32,
    /// Measurement protocol
    #[arg(long, value_enum)]
    pub mode: Mode,
}

impl Cli {
    /// Parses the arguments; an `Err` is a usage error, whose exit code is 2.
    pub fn try_parse_args<I, T>(args: I) -> Result<Self, clap::Error>
    where
        I: IntoIterator<Item = T>,
        T: Into<OsString> + Clone,
    {
        let cli = Self::try_parse_from(args)?;
        if cli.mode == Mode::Comm && cli.warmup_rounds == 0 {
            let reason = "comm mode describes the last warm-up round: --warmup-rounds must be >= 1";
            return Err(Self::command().error(ErrorKind::ValueValidation, reason));
        }
        Ok(cli)
    }

    pub fn rounds(&self) -> Rounds {
        Rounds {
            warmup: self.warmup_rounds,
            measure: self.measure_rounds,
            repetitions: self.repetitions,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use clap::error::ErrorKind;

    const USAGE_ERROR: i32 = 2;

    /// Parses valid arguments with the `(flag, value)` pairs of `changes` replaced or added.
    fn parse(changes: &[(&str, &str)]) -> Result<Cli, clap::Error> {
        let mut flags = vec![
            ("--topology", "topology.json"),
            ("--benchmark", "gradient"),
            ("--warmup-rounds", "3"),
            ("--measure-rounds", "5"),
            ("--repetitions", "2"),
            ("--mode", "timing"),
        ];
        for &(flag, value) in changes {
            match flags.iter_mut().find(|(known, _)| *known == flag) {
                Some(entry) => entry.1 = value,
                None => flags.push((flag, value)),
            }
        }
        let args = flags.into_iter().flat_map(|(flag, value)| [flag, value]);
        Cli::try_parse_args(std::iter::once("yaair-runner").chain(args))
    }

    fn usage_error(changes: &[(&str, &str)]) -> ErrorKind {
        let error = parse(changes).unwrap_err();
        assert_eq!(error.exit_code(), USAGE_ERROR);
        error.kind()
    }

    #[test]
    fn parses_every_flag() {
        let cli = parse(&[("--params", r#"{"depth": 3}"#)]).unwrap();
        assert_eq!(cli.topology, PathBuf::from("topology.json"));
        assert_eq!(cli.benchmark, Benchmark::Gradient);
        assert_eq!(cli.params.depth, 3);
        let rounds = Rounds {
            warmup: 3,
            measure: 5,
            repetitions: 2,
        };
        assert_eq!(cli.rounds(), rounds);
        assert_eq!(cli.mode, Mode::Timing);
    }

    #[test]
    fn params_default_to_an_empty_object() {
        assert_eq!(parse(&[]).unwrap().params, Params::default());
    }

    #[test]
    fn accepts_snake_case_benchmark_and_mode_names() {
        let cli = parse(&[("--benchmark", "vector_payload"), ("--mode", "comm")]).unwrap();
        assert_eq!(cli.benchmark, Benchmark::VectorPayload);
        assert_eq!(cli.mode, Mode::Comm);
    }

    #[test]
    fn rejects_unknown_flags() {
        assert_eq!(
            usage_error(&[("--target-id", "x")]),
            ErrorKind::UnknownArgument
        );
    }

    #[test]
    fn rejects_unknown_benchmarks_and_modes() {
        assert_eq!(
            usage_error(&[("--benchmark", "fib")]),
            ErrorKind::InvalidValue
        );
        assert_eq!(
            usage_error(&[("--mode", "profile")]),
            ErrorKind::InvalidValue
        );
    }

    #[test]
    fn rejects_malformed_or_unknown_params() {
        assert_eq!(
            usage_error(&[("--params", "{")]),
            ErrorKind::ValueValidation
        );
        assert_eq!(
            usage_error(&[("--params", r#"{"size": 1}"#)]),
            ErrorKind::ValueValidation
        );
    }

    #[test]
    fn rejects_out_of_range_round_counts() {
        assert_eq!(
            usage_error(&[("--measure-rounds", "0")]),
            ErrorKind::ValueValidation
        );
        assert_eq!(
            usage_error(&[("--repetitions", "0")]),
            ErrorKind::ValueValidation
        );
        assert_eq!(
            usage_error(&[("--warmup-rounds", "-1")]),
            ErrorKind::UnknownArgument
        );
    }

    #[test]
    fn comm_mode_needs_a_round_to_observe() {
        let error = usage_error(&[("--mode", "comm"), ("--warmup-rounds", "0")]);
        assert_eq!(error, ErrorKind::ValueValidation);
    }

    #[test]
    fn rejects_repeated_flags() {
        let error = Cli::try_parse_args(["yaair-runner", "--mode", "verify", "--mode", "comm"]);
        assert_eq!(error.unwrap_err().kind(), ErrorKind::ArgumentConflict);
    }

    #[test]
    fn requires_the_topology() {
        let error = Cli::try_parse_args(["yaair-runner", "--benchmark", "noop"]).unwrap_err();
        assert_eq!(error.kind(), ErrorKind::MissingRequiredArgument);
    }
}
