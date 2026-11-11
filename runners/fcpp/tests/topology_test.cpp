#include <sstream>
#include <stdexcept>

#include <catch2/catch_test_macros.hpp>
#include <catch2/matchers/catch_matchers_string.hpp>

#include "conformance_paths.hpp"
#include "topology.hpp"

using Catch::Matchers::ContainsSubstring;
using fcpp_runner::load_topology;
using fcpp_runner::read_topology;
using fcpp_runner::testing::topology_file;

namespace {

fcpp_runner::topology parse(char const* json) {
    std::istringstream input{json};
    return read_topology(input);
}

} // namespace

TEST_CASE("a line topology is loaded with its adjacency and weights") {
    auto const line = load_topology(topology_file("line_n10_s7.json"));

    CHECK(line.nodes == 10);
    CHECK(line.sources == std::vector<std::size_t>{0});
    CHECK(line.targets == std::vector<std::size_t>{5});
    CHECK(line.neighbors[1] == std::vector<std::size_t>{0, 2});
    CHECK(line.weights[1] == std::vector<double>{1.0, 1.3});
}

TEST_CASE("isolated nodes have no neighbors") {
    auto const isolated = load_topology(topology_file("kreg_n4_k0_s7.json"));

    CHECK(isolated.nodes == 4);
    CHECK(isolated.neighbors == std::vector<std::vector<std::size_t>>(4));
}

TEST_CASE("a missing topology file is reported") {
    CHECK_THROWS_WITH(load_topology(topology_file("missing.json")),
                      ContainsSubstring("missing.json"));
}

TEST_CASE("malformed topologies are rejected") {
    SECTION("invalid json") {
        CHECK_THROWS_AS(parse("{"), std::runtime_error);
    }
    SECTION("missing key") {
        CHECK_THROWS_AS(parse(R"({"nodes": 1, "sources": [], "targets": []})"), std::runtime_error);
    }
    SECTION("adjacency of the wrong length") {
        CHECK_THROWS_WITH(parse(R"({"nodes": 2, "sources": [], "targets": [],
                                    "neighbors": [[]], "weights": [[]]})"),
                          ContainsSubstring("neighbors"));
    }
    SECTION("neighbor out of range") {
        CHECK_THROWS_WITH(parse(R"({"nodes": 1, "sources": [], "targets": [],
                                    "neighbors": [[1]], "weights": [[1.0]]})"),
                          ContainsSubstring("out of range"));
    }
    SECTION("source out of range") {
        CHECK_THROWS_WITH(parse(R"({"nodes": 1, "sources": [3], "targets": [],
                                    "neighbors": [[]], "weights": [[]]})"),
                          ContainsSubstring("out of range"));
    }
    SECTION("weights not matching the neighbors") {
        CHECK_THROWS_WITH(parse(R"({"nodes": 2, "sources": [], "targets": [],
                                    "neighbors": [[1], [0]], "weights": [[1.0], []]})"),
                          ContainsSubstring("weights"));
    }
}
