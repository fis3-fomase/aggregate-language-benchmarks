#include <catch2/catch_test_macros.hpp>
#include <catch2/generators/catch_generators.hpp>
#include <catch2/matchers/catch_matchers_exception.hpp>
#include <catch2/matchers/catch_matchers_string.hpp>

#include "usage_error.hpp"
#include "workload.hpp"

using Catch::Matchers::ContainsSubstring;
using Catch::Matchers::MessageMatches;
using fcpp_runner::parse_params;
using fcpp_runner::usage_error;
using fcpp_runner::workload_params;

TEST_CASE("an empty parameter object selects the defaults") {
    auto const params = parse_params("{}");

    CHECK(params.depth == 8);
    CHECK(params.width == 4);
    CHECK(params.branches == 4);
    CHECK(params.payload_len == 1);
}

TEST_CASE("given parameters override the defaults") {
    auto const params = parse_params(R"({"depth": 16, "payload_len": 64})");

    CHECK(params.depth == 16);
    CHECK(params.payload_len == 64);
    CHECK(params.width == workload_params{}.width);
}

TEST_CASE("parameters lower than one are clamped to one") {
    auto const params = parse_params(R"({"width": 0, "branches": -3})");

    CHECK(params.width == 1);
    CHECK(params.branches == 1);
}

TEST_CASE("unknown parameters are usage errors") {
    CHECK_THROWS_MATCHES(parse_params(R"({"depht": 3})"), usage_error,
                         MessageMatches(ContainsSubstring("depht")));
}

TEST_CASE("parameters that are not an object of integers are usage errors") {
    auto const* const text =
        GENERATE(as<char const*>{}, "{", "[]", "3", R"({"depth": 1.5})", R"({"depth": "8"})",
                 R"({"depth": true})", R"({"depth": 10000000000})");
    CAPTURE(text);

    CHECK_THROWS_AS(parse_params(text), usage_error);
}
