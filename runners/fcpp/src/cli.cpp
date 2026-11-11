#include "cli.hpp"

#include <map>

#include <CLI/CLI.hpp>

#include "usage_error.hpp"

namespace fcpp_runner {

namespace {

std::map<std::string, run_mode> const& modes_by_name() {
    static std::map<std::string, run_mode> const names{
        {"verify", run_mode::verify},
        {"timing", run_mode::timing},
        {"memory", run_mode::memory},
        {"comm", run_mode::comm},
    };
    return names;
}

} // namespace

std::variant<run_config, cli_help> parse_cli(std::span<char const* const> argv) {
    CLI::App app{"FCPP runner of the aggregate language benchmarks (docs/runner-contract.md)"};
    run_config config;
    std::string params_json = "{}";
    app.add_option("--topology", config.topology, "Topology file")->required();
    app.add_option("--benchmark", config.workload, "Workload to run")
        ->required()
        ->transform(CLI::CheckedTransformer(benchmarks_by_name()));
    app.add_option("--params", params_json, "JSON object of workload parameters")
        ->capture_default_str();
    app.add_option("--warmup-rounds", config.rounds.warmup_rounds, "Rounds run before measuring")
        ->required();
    app.add_option("--measure-rounds", config.rounds.measure_rounds, "Rounds per measured sample")
        ->required()
        ->check(CLI::PositiveNumber);
    app.add_option("--repetitions", config.rounds.repetitions, "Timing samples")
        ->required()
        ->check(CLI::PositiveNumber);
    app.add_option("--mode", config.mode, "Measurement protocol")
        ->required()
        ->transform(CLI::CheckedTransformer(modes_by_name()));
    try {
        app.parse(static_cast<int>(argv.size()), argv.data());
    } catch (CLI::CallForHelp const&) {
        return cli_help{.text = app.help()};
    } catch (CLI::ParseError const& error) {
        throw usage_error(error.what());
    }
    config.params = parse_params(params_json);
    return config;
}

} // namespace fcpp_runner
