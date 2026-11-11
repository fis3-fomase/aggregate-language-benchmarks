#include <catch2/catch_test_macros.hpp>

#include "conformance_paths.hpp"
#include "modes/timing.hpp"
#include "network_factory.hpp"
#include "recording_network.hpp"
#include "topology.hpp"

using fcpp_runner::run_timing;
using fcpp_runner::testing::network_calls;
using fcpp_runner::testing::recording_factory;
using fcpp_runner::testing::recording_network;

TEST_CASE("timing runs a cold round, the warm-up and M primed samples of R rounds") {
    network_calls calls;

    auto const report = run_timing(recording_factory(calls),
                                   {.warmup_rounds = 3, .measure_rounds = 5, .repetitions = 2});

    CHECK(calls.created == 1);
    CHECK(calls.restarts == 2);
    CHECK(calls.steps == 1 + 2 + (2 * (2 + 5)));
    CHECK(report.samples.size() == 2);
    CHECK(report.checksum == (1 + 2 + (2 * 5)) * recording_network::step_checksum);
}

TEST_CASE("the cold round runs even without warm-up rounds") {
    network_calls calls;

    auto const report = run_timing(recording_factory(calls),
                                   {.warmup_rounds = 0, .measure_rounds = 4, .repetitions = 1});

    CHECK(calls.steps == 1 + 2 + 4);
    CHECK(report.checksum == (1 + 4) * recording_network::step_checksum);
}

TEST_CASE("timing samples measure wall and process cpu time") {
    auto const graph =
        fcpp_runner::load_topology(fcpp_runner::testing::topology_file("kreg_n16_k4_s7.json"));
    auto const factory = [&] {
        return fcpp_runner::make_network(fcpp_runner::benchmark::gradient, graph, {});
    };

    auto const report =
        run_timing(factory, {.warmup_rounds = 2, .measure_rounds = 10, .repetitions = 3});

    CHECK(report.cold_round_ns > 0);
    REQUIRE(report.samples.size() == 3);
    for (auto const& sample : report.samples) {
        CHECK(sample.wall_ns > 0);
        REQUIRE(sample.cpu_ns.has_value());
        CHECK(*sample.cpu_ns >= 0);
    }
    CHECK(report.checksum > 0);
}
