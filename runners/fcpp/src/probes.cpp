#include "probes.hpp"

#include <chrono>
#include <ctime>

namespace fcpp_runner::probes {

namespace {

constexpr std::int64_t nanoseconds_per_second = 1'000'000'000;

} // namespace

std::int64_t wall_ns() {
    auto const since_epoch = std::chrono::steady_clock::now().time_since_epoch();
    return std::chrono::duration_cast<std::chrono::nanoseconds>(since_epoch).count();
}

std::optional<std::int64_t> cpu_ns() {
    timespec time{};
    if (clock_gettime(CLOCK_PROCESS_CPUTIME_ID, &time) != 0) {
        return std::nullopt;
    }
    return (static_cast<std::int64_t>(time.tv_sec) * nanoseconds_per_second) + time.tv_nsec;
}

} // namespace fcpp_runner::probes
