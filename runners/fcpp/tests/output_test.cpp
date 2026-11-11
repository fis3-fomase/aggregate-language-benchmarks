#include <limits>

#include <catch2/catch_test_macros.hpp>

#include "output.hpp"

using fcpp_runner::to_json;

namespace {

constexpr double infinity = std::numeric_limits<double>::infinity();

} // namespace

TEST_CASE("verify reports list the results with null for non-finite values") {
    auto const json = to_json(fcpp_runner::verify_report{.results = {0.0, 1.5, infinity}});

    CHECK(json.dump() == R"({"mode":"verify","results":[0.0,1.5,null]})");
}
