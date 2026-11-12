#include <catch2/catch_test_macros.hpp>

#include "modes/memory.hpp"
#include "recording_network.hpp"

using fcpp_runner::testing::network_calls;
using fcpp_runner::testing::recording_factory;

TEST_CASE("memory mode runs W warm-up rounds then R measured rounds on one network") {
    network_calls calls;

    fcpp_runner::run_memory(recording_factory(calls),
                            {.warmup_rounds = 3, .measure_rounds = 5, .repetitions = 1});

    CHECK(calls.created == 1);
    CHECK(calls.steps == 3 + 5);
    CHECK(calls.restarts == 0);
}

TEST_CASE("without the counting allocator heap sizes are not measurable") {
    network_calls calls;

    auto const report = fcpp_runner::run_memory(
        recording_factory(calls), {.warmup_rounds = 1, .measure_rounds = 1, .repetitions = 1});

    CHECK_FALSE(report.retained_bytes.has_value());
    CHECK_FALSE(report.allocated_bytes.has_value());
}

TEST_CASE("memory mode reports the peak resident set of the process") {
    network_calls calls;

    auto const report = fcpp_runner::run_memory(
        recording_factory(calls), {.warmup_rounds = 1, .measure_rounds = 1, .repetitions = 1});

    REQUIRE(report.peak_rss_kib.has_value());
    CHECK(*report.peak_rss_kib > 0);
}
