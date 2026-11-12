#include <sstream>
#include <string>
#include <vector>

#include <catch2/catch_test_macros.hpp>
#include <catch2/generators/catch_generators.hpp>
#include <nlohmann/json.hpp>

#include "app.hpp"
#include "conformance_paths.hpp"

namespace {

struct outcome {
    int status;
    std::string out;
    std::string err;
};

outcome run_with(std::vector<std::string> const& arguments) {
    std::vector<char const*> argv{"fcpp-runner"};
    for (auto const& argument : arguments) {
        argv.push_back(argument.c_str());
    }
    std::ostringstream out;
    std::ostringstream err;
    int const status = fcpp_runner::run(argv, out, err);
    return {.status = status, .out = out.str(), .err = err.str()};
}

std::vector<std::string> gradient_in(std::string const& mode) {
    return {
        "--topology",       fcpp_runner::testing::topology_file("kreg_n16_k4_s7.json").string(),
        "--benchmark",      "gradient",
        "--warmup-rounds",  "3",
        "--measure-rounds", "5",
        "--repetitions",    "2",
        "--mode",           mode,
    };
}

} // namespace

TEST_CASE("every mode prints a single json line on stdout") {
    auto const mode = GENERATE(as<std::string>{}, "verify", "timing", "memory", "comm");

    auto const result = run_with(gradient_in(mode));

    CHECK(result.status == 0);
    REQUIRE(result.out.find('\n') == result.out.size() - 1);
    CHECK(nlohmann::json::parse(result.out).at("mode") == mode);
    CHECK(result.err.empty());
}

TEST_CASE("verify prints the results of every node") {
    auto const result = run_with(gradient_in("verify"));

    CHECK(nlohmann::json::parse(result.out).at("results").size() == 16);
}

TEST_CASE("usage errors exit with status 2 and print nothing on stdout") {
    auto arguments = gradient_in("verify");
    arguments.emplace_back("--target-id");
    arguments.emplace_back("fcpp/cpp-gcc");

    auto const result = run_with(arguments);

    CHECK(result.status == 2);
    CHECK(result.out.empty());
    CHECK_FALSE(result.err.empty());
}

TEST_CASE("other failures exit with status 1") {
    auto arguments = gradient_in("verify");
    arguments[1] = "missing-topology.json";

    auto const result = run_with(arguments);

    CHECK(result.status == 1);
    CHECK(result.out.empty());
    CHECK_FALSE(result.err.empty());
}

TEST_CASE("help is printed on stdout") {
    auto const result = run_with({"--help"});

    CHECK(result.status == 0);
    CHECK(result.out.find("--benchmark") != std::string::npos);
}
