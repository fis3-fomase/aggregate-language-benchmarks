use std::process::ExitCode;

use yaair_runner::cli::Cli;

fn main() -> ExitCode {
    let cli = Cli::try_parse_args(std::env::args_os()).unwrap_or_else(|usage| usage.exit());
    match yaair_runner::run(&cli) {
        Ok(output) => {
            println!("{output}");
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("yaair-runner: {error}");
            ExitCode::FAILURE
        }
    }
}
