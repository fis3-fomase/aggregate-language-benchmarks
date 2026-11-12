#include <initializer_list>
#include <string>
#include <variant>
#include <vector>

#include <catch2/catch_test_macros.hpp>
#include <catch2/generators/catch_generators.hpp>
#include <catch2/matchers/catch_matchers_string.hpp>

#include "cli.hpp"
#include "usage_error.hpp"
#include "workload.hpp"

using fcpp_runner::benchmark;
using fcpp_runner::cli_help;
using fcpp_runner::parse_cli;
using fcpp_runner::run_config;
using fcpp_runner::run_mode;
using fcpp_runner::usage_error;

namespace {

std::vector<std::string> valid_arguments() {
    return {
        "runner",
        "--topology",
        "topo.json",
        "--benchmark",
        "call_depth",
        "--params",
        R"({"depth": 16})",
        "--warmup-rounds",
        "3",
        "--measure-rounds",
        "5",
        "--repetitions",
        "7",
        "--mode",
        "timing",
    };
}

std::variant<run_config, cli_help> parse(std::vector<std::string> const& arguments) {
    std::vector<char const*> argv;
    argv.reserve(arguments.size());
    for (auto const& argument : arguments) {
        argv.push_back(argument.c_str());
    }
    return parse_cli(argv);
}

std::vector<std::string> with(std::initializer_list<std::string> extra) {
    auto arguments = valid_arguments();
    arguments.insert(arguments.end(), extra);
    return arguments;
}

std::vector<std::string> replacing(std::string const& flag, std::string const& value) {
    auto arguments = valid_arguments();
    for (std::size_t index = 0; index + 1 < arguments.size(); ++index) {
        if (arguments[index] == flag) {
            arguments[index + 1] = value;
        }
    }
    return arguments;
}

} // namespace

TEST_CASE("a complete command line is parsed into a run configuration") {
    auto const config = std::get<run_config>(parse(valid_arguments()));

    CHECK(config.topology == "topo.json");
    CHECK(config.workload == benchmark::call_depth);
    CHECK(config.params.depth == 16);
    CHECK(config.rounds.warmup_rounds == 3);
    CHECK(config.rounds.measure_rounds == 5);
    CHECK(config.rounds.repetitions == 7);
    CHECK(config.mode == run_mode::timing);
}

TEST_CASE("parameters default to an empty object") {
    auto arguments = valid_arguments();
    std::erase(arguments, "--params");
    std::erase(arguments, R"({"depth": 16})");

    auto const config = std::get<run_config>(parse(arguments));

    CHECK(config.params.depth == fcpp_runner::workload_params::default_depth);
}

TEST_CASE("every mode is accepted") {
    auto const [name, mode] = GENERATE(table<char const*, run_mode>({
        {"verify", run_mode::verify},
        {"timing", run_mode::timing},
        {"memory", run_mode::memory},
        {"comm", run_mode::comm},
    }));

    CHECK(std::get<run_config>(parse(replacing("--mode", name))).mode == mode);
}

TEST_CASE("help is reported instead of a configuration") {
    auto const result = parse({"runner", "--help"});

    REQUIRE(std::holds_alternative<cli_help>(result));
    CHECK_THAT(std::get<cli_help>(result).text, Catch::Matchers::ContainsSubstring("--topology"));
}

TEST_CASE("invalid command lines are usage errors") {
    auto const arguments =
        GENERATE(with({"--target-id", "x"}), with({"extra"}), with({"--mode", "verify"}),
                 replacing("--benchmark", "gradients"), replacing("--benchmark", "3"),
                 replacing("--mode", "profile"), replacing("--mode", "0"),
                 replacing("--params", "{"), replacing("--params", R"({"size": 1})"),
                 replacing("--warmup-rounds", "-1"), replacing("--measure-rounds", "0"),
                 replacing("--repetitions", "0"), replacing("--repetitions", "many"),
                 std::vector<std::string>{"runner", "--topology", "topo.json"});
    CAPTURE(arguments);

    CHECK_THROWS_AS(parse(arguments), usage_error);
}
