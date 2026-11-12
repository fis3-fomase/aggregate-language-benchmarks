#include <catch2/catch_test_macros.hpp>

#include "modes/comm.hpp"
#include "recording_network.hpp"

using fcpp_runner::run_comm;
using fcpp_runner::testing::network_calls;
using fcpp_runner::testing::recording_factory;
using fcpp_runner::testing::recording_network;

TEST_CASE("comm mode describes the broadcasts of the last of W rounds") {
    network_calls calls;

    auto const report = run_comm(recording_factory(calls),
                                 {.warmup_rounds = 3, .measure_rounds = 1, .repetitions = 1});

    CHECK(calls.steps == 3);
    CHECK(report.wire_format == "fcpp-osstream");
    REQUIRE(report.nodes.size() == recording_network::sent.size());
    auto const& reached = report.nodes[0];
    CHECK(reached.entries == recording_network::sent[0].entries);
    CHECK(reached.bytes_to == std::vector<std::size_t>(recording_network::sent[0].recipients,
                                                       recording_network::sent[0].bytes));
    CHECK(report.nodes[1].bytes_to.empty());
}

TEST_CASE("fcpp broadcasts hashed traces") {
    network_calls calls;

    auto const report = run_comm(recording_factory(calls),
                                 {.warmup_rounds = 1, .measure_rounds = 1, .repetitions = 1});

    for (auto const& node : report.nodes) {
        CHECK_FALSE(node.max_depth.has_value());
        CHECK(node.broadcastable);
    }
}
