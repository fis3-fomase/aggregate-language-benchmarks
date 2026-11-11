#include <catch2/catch_test_macros.hpp>

#include "probes.hpp"

TEST_CASE("the wall clock is monotonic") {
    auto const before = fcpp_runner::probes::wall_ns();

    CHECK(fcpp_runner::probes::wall_ns() >= before);
}

TEST_CASE("the process cpu time is available on this platform") {
    auto const cpu = fcpp_runner::probes::cpu_ns();

    REQUIRE(cpu.has_value());
    CHECK(*cpu > 0);
}
