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

TEST_CASE("broadcasts carry one value entry per exchange to every neighbor") {
    auto const graph = fcpp_runner::load_topology(topology_file("kreg_n16_k4_s7.json"));
    auto const network = make_network(benchmark::comm_width, graph, workload_params{.width = 3});
    network->step();

    for (auto const& sent : network->broadcasts()) {
        CHECK(sent.entries == 3);
        CHECK(sent.recipients == 4);
        CHECK(sent.bytes > 0);
    }
}

TEST_CASE("state kept with old is not broadcast") {
    auto const graph = fcpp_runner::load_topology(topology_file("kreg_n16_k4_s7.json"));
    auto const network = make_network(benchmark::state_counter, graph, workload_params{});
    network->step();

    CHECK(network->broadcasts().front().entries == 0);
}

TEST_CASE("broadcasts carry the whole payload vector") {
    auto const graph = fcpp_runner::load_topology(topology_file("kreg_n16_k4_s7.json"));
    auto const short_payload = make_network(benchmark::vector_payload, graph, workload_params{});
    auto const long_payload =
        make_network(benchmark::vector_payload, graph, workload_params{.payload_len = 65});
    short_payload->step();
    long_payload->step();

    CHECK(long_payload->broadcasts().front().bytes - short_payload->broadcasts().front().bytes ==
          64 * sizeof(double));
}

TEST_CASE("before the first round nodes would broadcast an empty export") {
    auto const graph = fcpp_runner::load_topology(topology_file("kreg_n16_k4_s7.json"));
    auto const network = make_network(benchmark::gradient, graph, workload_params{});

    CHECK(network->broadcasts().front().entries == 0);
}
