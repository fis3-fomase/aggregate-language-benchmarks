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

//! Required option accepting only the names in `names` (CLI11 transformers also accept values).
template <typename Enum>
void add_named_option(CLI::App& app, std::string const& flag, std::string const& description,
                      std::map<std::string, Enum> const& names, Enum& target) {
    app.add_option_function<std::string>(
           flag, [&names, &target](std::string const& name) { target = names.at(name); },
           description)
        ->required()
        ->check(CLI::IsMember(names));
}

} // namespace

std::variant<run_config, cli_help> parse_cli(std::span<char const* const> argv) {
    CLI::App app{"FCPP runner of the aggregate language benchmarks (docs/runner-contract.md)"};
    run_config config;
    std::string params_json = "{}";
    app.add_option("--topology", config.topology, "Topology file")->required();
    add_named_option(app, "--benchmark", "Workload to run", benchmarks_by_name(), config.workload);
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
    add_named_option(app, "--mode", "Measurement protocol", modes_by_name(), config.mode);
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
