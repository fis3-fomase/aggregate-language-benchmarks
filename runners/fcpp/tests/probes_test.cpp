#include <chrono>
#include <thread>

#include <catch2/catch_test_macros.hpp>

#include "probes.hpp"

TEST_CASE("the wall clock is monotonic") {
    auto const before = fcpp_runner::probes::wall_ns();

    CHECK(fcpp_runner::probes::wall_ns() >= before);
}

TEST_CASE("the cpu time is available on this platform") {
    auto const cpu = fcpp_runner::probes::cpu_ns();

    REQUIRE(cpu.has_value());
    CHECK(*cpu > 0);
}

TEST_CASE("the cpu time is the one of the calling thread") {
    using namespace std::chrono_literals;
    constexpr auto busy_time = 100ms;
    auto const before = fcpp_runner::probes::cpu_ns();

    std::thread busy{[&] {
        auto const start = std::chrono::steady_clock::now();
        while (std::chrono::steady_clock::now() - start < busy_time) {
        }
    }};
    busy.join();
    auto const after = fcpp_runner::probes::cpu_ns();

    REQUIRE(before.has_value());
    REQUIRE(after.has_value());
    CHECK(std::chrono::nanoseconds{*after - *before} < busy_time / 2);
}
