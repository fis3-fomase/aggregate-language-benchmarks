#include <array>
#include <bit>
#include <cstddef>
#include <cstdint>
#include <memory>

#include <catch2/catch_test_macros.hpp>

#include "alloc_counter.hpp"
#include "conformance_paths.hpp"
#include "modes/memory.hpp"
#include "network_factory.hpp"
#include "topology.hpp"

namespace alloc_counter = fcpp_runner::alloc_counter;

namespace {

constexpr std::size_t block_size = 1000;
constexpr std::size_t wide_alignment = 64;

struct alignas(wide_alignment) wide_block {
    std::array<std::byte, wide_alignment> bytes;
};

} // namespace

TEST_CASE("allocations are counted until they are freed") {
    auto const live_before = alloc_counter::live_bytes().value();
    auto const allocated_before = alloc_counter::allocated_bytes().value();

    auto block = std::make_unique<std::array<std::byte, block_size>>();
    auto const live_while_allocated = alloc_counter::live_bytes().value();
    block.reset();
    auto const live_after = alloc_counter::live_bytes().value();
    auto const allocated_after = alloc_counter::allocated_bytes().value();

    CHECK(live_while_allocated - live_before == block_size);
    CHECK(live_after == live_before);
    CHECK(allocated_after - allocated_before == block_size);
}

TEST_CASE("over-aligned allocations are counted and aligned") {
    auto const live_before = alloc_counter::live_bytes().value();

    auto block = std::make_unique<wide_block>();
    auto const live_while_allocated = alloc_counter::live_bytes().value();
    auto const address = std::bit_cast<std::uintptr_t>(block.get());
    block.reset();

    CHECK(address % wide_alignment == 0);
    CHECK(live_while_allocated - live_before == sizeof(wide_block));
    CHECK(alloc_counter::live_bytes().value() == live_before);
}

TEST_CASE("memory mode reports the retained and allocated bytes of a network") {
    auto const graph =
        fcpp_runner::load_topology(fcpp_runner::testing::topology_file("kreg_n16_k4_s7.json"));
    auto const factory = [&] {
        return fcpp_runner::make_network(fcpp_runner::benchmark::gradient, graph, {});
    };

    auto const report = fcpp_runner::run_memory(
        factory, {.warmup_rounds = 3, .measure_rounds = 5, .repetitions = 1});

    REQUIRE(report.retained_bytes.has_value());
    REQUIRE(report.allocated_bytes.has_value());
    CHECK(*report.retained_bytes > 0);
    CHECK(*report.allocated_bytes > 0);
}
