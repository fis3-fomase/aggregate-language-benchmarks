#include <cmath>
#include <fstream>
#include <optional>
#include <string>
#include <vector>

#include <catch2/catch_test_macros.hpp>
#include <catch2/generators/catch_generators.hpp>
#include <catch2/generators/catch_generators_range.hpp>
#include <catch2/matchers/catch_matchers_floating_point.hpp>
#include <nlohmann/json.hpp>

#include "conformance_paths.hpp"
#include "modes/verify.hpp"
#include "network_factory.hpp"
#include "topology.hpp"
#include "workload.hpp"

namespace {

using fcpp_runner::testing::conformance_dir;

struct conformance_case {
    std::string id;
    std::string topology;
    fcpp_runner::benchmark workload;
    fcpp_runner::workload_params params;
    std::size_t rounds;
    std::vector<std::optional<double>> expected;
};

constexpr double relative_tolerance = 1e-9;
constexpr double absolute_tolerance = 1e-9;

//! Golden values: `null` stands for +infinity.
std::vector<std::optional<double>> parse_expected(nlohmann::json const& values) {
    std::vector<std::optional<double>> expected;
    for (auto const& value : values) {
        expected.push_back(value.is_null() ? std::nullopt : std::optional{value.get<double>()});
    }
    return expected;
}

conformance_case parse_case(nlohmann::json const& entry) {
    return {
        .id = entry.at("id").get<std::string>(),
        .topology = entry.at("topology").get<std::string>(),
        .workload = fcpp_runner::benchmarks_by_name().at(entry.at("benchmark").get<std::string>()),
        .params = fcpp_runner::parse_params(entry.at("params").dump()),
        .rounds = entry.at("rounds").get<std::size_t>(),
        .expected = parse_expected(entry.at("expected")),
    };
}

std::vector<conformance_case> cases_of(std::string const& benchmark) {
    std::ifstream input{conformance_dir() / "cases.json"};
    auto const document = nlohmann::json::parse(input);
    std::vector<conformance_case> cases;
    for (auto const& entry : document.at("cases")) {
        if (entry.at("benchmark") == benchmark) {
            cases.push_back(parse_case(entry));
        }
    }
    return cases;
}

std::vector<double> verify(conformance_case const& golden) {
    auto const graph = fcpp_runner::load_topology(conformance_dir() / golden.topology);
    auto const factory = [&] {
        return fcpp_runner::make_network(golden.workload, graph, golden.params);
    };
    return fcpp_runner::run_verify(factory, {.measure_rounds = golden.rounds}).results;
}

void check_matches_golden_results(std::string const& benchmark) {
    auto const cases = cases_of(benchmark);
    REQUIRE_FALSE(cases.empty());
    auto const golden = GENERATE_COPY(from_range(cases));
    CAPTURE(golden.id);

    auto const actual = verify(golden);

    REQUIRE(actual.size() == golden.expected.size());
    for (std::size_t node = 0; node < actual.size(); ++node) {
        CAPTURE(node);
        if (auto const expected = golden.expected[node]) {
            CHECK_THAT(actual[node], Catch::Matchers::WithinRel(*expected, relative_tolerance) ||
                                         Catch::Matchers::WithinAbs(*expected, absolute_tolerance));
        } else {
            CHECK_FALSE(std::isfinite(actual[node]));
        }
    }
}

} // namespace

TEST_CASE("noop matches the golden results") {
    check_matches_golden_results("noop");
}

TEST_CASE("state_counter matches the golden results") {
    check_matches_golden_results("state_counter");
}

TEST_CASE("nbr_min matches the golden results") {
    check_matches_golden_results("nbr_min");
}

TEST_CASE("gradient matches the golden results") {
    check_matches_golden_results("gradient");
}

TEST_CASE("channel matches the golden results") {
    check_matches_golden_results("channel");
}

TEST_CASE("call_depth matches the golden results") {
    check_matches_golden_results("call_depth");
}

TEST_CASE("comm_width matches the golden results") {
    check_matches_golden_results("comm_width");
}

TEST_CASE("domain_branch matches the golden results") {
    check_matches_golden_results("domain_branch");
}

TEST_CASE("vector_payload matches the golden results") {
    check_matches_golden_results("vector_payload");
}
