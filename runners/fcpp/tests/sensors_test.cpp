#include <cmath>
#include <vector>

#include <catch2/catch_test_macros.hpp>
#include <catch2/matchers/catch_matchers_floating_point.hpp>

#include "lib/data/field.hpp"

#include "conformance_paths.hpp"
#include "sensors.hpp"
#include "topology.hpp"

using Catch::Matchers::WithinRel;
using fcpp_runner::load_topology;
using fcpp_runner::make_sensors;
using fcpp_runner::workload_params;
using fcpp_runner::testing::topology_file;

TEST_CASE("sources and targets are flagged") {
    auto const line = load_topology(topology_file("line_n10_s7.json"));
    auto const sensors = make_sensors(line, workload_params{});

    REQUIRE(sensors.size() == 10);
    CHECK(sensors[0].is_source);
    CHECK_FALSE(sensors[1].is_source);
    CHECK(sensors[5].is_target);
    CHECK_FALSE(sensors[0].is_target);
}

TEST_CASE("edge weights form a neighbor field that is infinite elsewhere") {
    auto const line = load_topology(topology_file("line_n10_s7.json"));
    auto const sensors = make_sensors(line, workload_params{});
    auto const& weight = sensors[1].nbr_weight;

    CHECK(fcpp::details::self(weight, 0) == 1.0);
    CHECK(fcpp::details::self(weight, 2) == 1.3);
    CHECK(std::isinf(fcpp::details::other(weight)));
}

TEST_CASE("the payload of node i holds (i + 1) + 0.001 x") {
    auto const line = load_topology(topology_file("line_n10_s7.json"));
    auto const sensors = make_sensors(line, workload_params{.payload_len = 3});

    auto const& payload = sensors[4].payload;
    REQUIRE(payload.size() == 3);
    CHECK(payload[0] == 5.0);
    CHECK_THAT(payload[2], WithinRel(5.002));
}
