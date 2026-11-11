#include <vector>

#include <catch2/catch_test_macros.hpp>

#include "conformance_paths.hpp"
#include "network_factory.hpp"
#include "topology.hpp"
#include "workload.hpp"

using fcpp_runner::benchmark;
using fcpp_runner::make_network;
using fcpp_runner::workload_params;
using fcpp_runner::testing::topology_file;

TEST_CASE("a step returns the sum of the finite results of the round") {
    auto const graph = fcpp_runner::load_topology(topology_file("line_n10_s7.json"));
    auto const network = make_network(benchmark::state_counter, graph, workload_params{});

    CHECK(network->step() == 10.0);
    CHECK(network->step() == 20.0);
}

TEST_CASE("non-finite results do not contribute to the step checksum") {
    auto const graph = fcpp_runner::load_topology(topology_file("line_n10_s7.json"));
    auto const network = make_network(benchmark::gradient, graph, workload_params{});

    CHECK(network->step() == 0.0);
}

TEST_CASE("a restarted network behaves like a fresh one") {
    auto const graph = fcpp_runner::load_topology(topology_file("line_n10_s7.json"));
    auto const network = make_network(benchmark::state_counter, graph, workload_params{});
    network->step();
    network->step();

    network->restart();
    network->step();

    CHECK(network->results() == std::vector<double>(10, 1.0));
}
