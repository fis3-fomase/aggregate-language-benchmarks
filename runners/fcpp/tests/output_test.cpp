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

TEST_CASE("timing reports give raw nanoseconds, with null cpu time when unavailable") {
    fcpp_runner::timing_report const report{
        .cold_round_ns = 81234,
        .samples = {{.wall_ns = 1203345, .cpu_ns = 1201110}, {.wall_ns = 7, .cpu_ns = {}}},
        .checksum = 4312.5,
    };

    CHECK(to_json(report).dump() ==
          R"({"mode":"timing","cold_round_ns":81234,"samples":[{"wall_ns":1203345,)"
          R"("cpu_ns":1201110},{"wall_ns":7,"cpu_ns":null}],"checksum":4312.5})");
}

TEST_CASE("memory reports give raw byte counts or null") {
    fcpp_runner::memory_report const report{
        .retained_bytes = 812345, .allocated_bytes = {}, .peak_rss_kib = 4096};

    CHECK(
        to_json(report).dump() ==
        R"({"mode":"memory","retained_bytes":812345,"allocated_bytes":null,"peak_rss_kib":4096})");
}

TEST_CASE("comm reports describe every node's messages") {
    fcpp_runner::comm_report const report{
        .wire_format = "fcpp-osstream",
        .nodes = {{.entries = 3, .max_depth = {}, .bytes_to = {57, 57}, .broadcastable = true}},
    };

    CHECK(to_json(report).dump() ==
          R"({"mode":"comm","wire_format":"fcpp-osstream","nodes":[{"entries":3,)"
          R"("max_depth":null,"bytes_to":[57,57],"broadcastable":true}]})");
}
